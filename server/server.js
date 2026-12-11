
const express = require("express");
const http = require("http");
const WebSocket = require("ws");
const path = require("path");
const { discoverSamsungTVs } = require("../agent/discovery");

const app = express();
const server = http.createServer(app);

app.use(express.json());
app.use(express.static(path.join(__dirname, "../public")));

const PORT = 3000;

let tvSocket = null;
let tvIp = null;
let tvName = null;
let tvModel = null;
let connecting = false;

const allowedKeys = [
  "KEY_UP", "KEY_DOWN", "KEY_LEFT", "KEY_RIGHT",
  "KEY_ENTER", "KEY_RETURN", "KEY_HOME",
  "KEY_VOLUP", "KEY_VOLDOWN", "KEY_MUTE",
  "KEY_CHUP", "KEY_CHDOWN", "KEY_POWER", "KEY_POWEROFF",
  "KEY_PLAY", "KEY_PAUSE", "KEY_EXIT"
];

// Estado del control
app.get("/api/status", (req, res) => {
  res.json({
    connected: tvSocket?.readyState === WebSocket.OPEN,
    connecting,
    tvIp,
    tvName,
    tvModel
  });
});

// Buscar televisores automáticamente
app.get("/api/discover", async (req, res) => {
  try {
    console.log("Buscando televisores...");

    const televisions = await discoverSamsungTVs();

    res.json({
      success: true,
      televisions
    });
  } catch (error) {
    console.error("Error buscando televisores:", error);

    res.status(500).json({
      success: false,
      error: "No se pudieron buscar televisores"
    });
  }
});

// Conectar con un televisor
app.post("/api/connect", async (req, res) => {
  const { ip, port = 8001 } = req.body;

  if (!ip) {
    return res.status(400).json({
      error: "No se indicó la IP del televisor"
    });
  }

  if (connecting) {
    return res.status(409).json({
      error: "Ya hay una conexión en proceso"
    });
  }

  if (tvSocket) {
    tvSocket.removeAllListeners();
    tvSocket.terminate();
    tvSocket = null;
  }

  connecting = true;

  const name = Buffer.from("UniversalRemote").toString("base64");
  const url =
    `ws://${ip}:${port}/api/v2/channels/samsung.remote.control?name=${encodeURIComponent(name)}`;

  const socket = new WebSocket(url);
  tvSocket = socket;

  let answered = false;

  const timeout = setTimeout(() => {
    if (!answered) {
      answered = true;
      connecting = false;
      socket.terminate();

      if (tvSocket === socket) tvSocket = null;

      res.status(504).json({
        error: "El televisor no respondió a tiempo"
      });
    }
  }, 10000);

  socket.on("open", () => {
    console.log("Conexión con Samsung establecida:", ip);

    tvIp = ip;
    connecting = false;
    tvName = "[TV] Samsung";
    
    if (!answered) {
      answered = true;
      clearTimeout(timeout);

      res.json({
        success: true,
        message: "Conectado al televisor"
      });
    }
  });

  socket.on("message", (data) => {
    try {
      const message = JSON.parse(data.toString());
      console.log("TV:", message.event || message);
    } catch {
      console.log("Mensaje recibido:", data.toString());
    }
  });

  socket.on("error", (error) => {
    console.error("Error de conexión:", error.message);

    connecting = false;

    if (!answered) {
      answered = true;
      clearTimeout(timeout);

      if (tvSocket === socket) tvSocket = null;

      res.status(500).json({
        error: "No se pudo conectar con el televisor"
      });
    }
  });

  socket.on("close", () => {
    console.log("Conexión cerrada");

    if (tvSocket === socket) {
      tvSocket = null;
      tvIp = null;
      tvName = null;
      tvModel = null;
    }

    connecting = false;
  });
});

// Enviar comandos al televisor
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

  res.json({
    success: true,
    key
  });
});

// Desconectar
app.post("/api/disconnect", (req, res) => {
  if (tvSocket) {
    tvSocket.close();
    tvSocket = null;
  }

  tvIp = null;
  tvName = null;
  tvModel = null;

  res.json({ success: true });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Universal Remote activo en http://localhost:${PORT}`);
});
