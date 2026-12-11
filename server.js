
const express = require("express");
const http = require("http");
const WebSocket = require("ws");

const app = express();
const server = http.createServer(app);

app.use(express.json());
app.use(express.static("public"));

let tvSocket = null;
let tvToken = "";
let tvIp = "";

const PORT = 3000;

const allowedKeys = [
  "KEY_UP", "KEY_DOWN", "KEY_LEFT", "KEY_RIGHT",
  "KEY_ENTER", "KEY_RETURN", "KEY_HOME",
  "KEY_VOLUP", "KEY_VOLDOWN", "KEY_MUTE",
  "KEY_CHUP", "KEY_CHDOWN", "KEY_POWER",
  "KEY_PLAY", "KEY_PAUSE", "KEY_EXIT"
];

app.get("/api/status", (req, res) => {
  res.json({
    connected: tvSocket?.readyState === WebSocket.OPEN,
    tvIp
  });
});

app.post("/api/connect", (req, res) => {
  const { ip } = req.body;

  if (!ip) {
    return res.status(400).json({
      error: "Debes ingresar la IP del televisor"
    });
  }

  if (tvSocket) tvSocket.close();

  tvIp = ip;
  const name = Buffer.from("UniversalRemote").toString("base64");

  const url =
    `wss://${ip}:8002/api/v2/channels/samsung.remote.control` +
    `?name=${encodeURIComponent(name)}&token=${tvToken}`;

  tvSocket = new WebSocket(url, {
    rejectUnauthorized: false
  });

  tvSocket.on("open", () => {
    console.log("Conexión con Samsung establecida");
  });

  tvSocket.on("message", (data) => {
    try {
      const message = JSON.parse(data.toString());

      if (message.data?.token) {
        tvToken = String(message.data.token);
        console.log("Autorización recibida");
      }

      console.log("TV:", message.event || message);
    } catch {
      console.log("Mensaje recibido:", data.toString());
    }
  });

  tvSocket.on("error", (error) => {
    console.error("Error de conexión:", error.message);
  });

  tvSocket.on("close", () => {
    console.log("Conexión cerrada");
  });

  res.json({
    message: "Solicitud de conexión enviada. Revisa tu televisor."
  });
});

app.post("/api/key", (req, res) => {
  const { key } = req.body;

  if (!allowedKeys.includes(key)) {
    return res.status(400).json({
      error: "Comando no permitido"
    });
  }

  if (!tvSocket || tvSocket.readyState !== WebSocket.OPEN) {
    return res.status(400).json({
      error: "El televisor no está conectado"
    });
  }

  tvSocket.send(JSON.stringify({
    method: "ms.remote.control",
    params: {
      Cmd: "Click",
      DataOfCmd: key,
      Option: "false",
      TypeOfRemote: "SendRemoteKey"
    }
  }));

  res.json({ success: true, key });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Universal Remote activo en puerto ${PORT}`);
});
