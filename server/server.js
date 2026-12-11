
const express = require("express");
const http = require("http");
const WebSocket = require("ws");
const path = require("path");

const app = express();
const server = http.createServer(app);

const wss = new WebSocket.Server({ noServer: true });

app.use(express.json());
app.use(express.static(path.join(__dirname, "../public")));

const PORT = process.env.PORT || 3000;
const REMOTE_TOKEN = process.env.REMOTE_TOKEN;

let agentSocket = null;
let tvConnected = false;
let tvInfo = null;

// Conexión segura del agente
server.on("upgrade", (req, socket, head) => {
  const url = new URL(req.url, "http://localhost");

  if (
    url.pathname !== "/agent" ||
    !REMOTE_TOKEN ||
    url.searchParams.get("token") !== REMOTE_TOKEN
  ) {
    socket.destroy();
    return;
  }

  wss.handleUpgrade(req, socket, head, ws => {
    wss.emit("connection", ws, req);
  });
});

wss.on("connection", ws => {
  if (agentSocket && agentSocket.readyState === WebSocket.OPEN) {
    agentSocket.close();
  }

  agentSocket = ws;
  console.log("Agente conectado");

  ws.on("message", data => {
    try {
      const message = JSON.parse(data.toString());

      if (message.type === "status") {
        tvConnected = message.connected;
        tvInfo = message.tv || null;

        console.log(
          "Estado del televisor:",
          tvConnected ? "Conectado" : "Desconectado"
        );
      }
    } catch (error) {
      console.error("Mensaje inválido del agente");
    }
  });

  ws.on("close", () => {
    if (agentSocket === ws) {
      agentSocket = null;
      tvConnected = false;
      tvInfo = null;
    }

    console.log("Agente desconectado");
  });
});

// Estado
app.get("/api/status", (req, res) => {
  res.json({
    connected:
      agentSocket?.readyState === WebSocket.OPEN && tvConnected,
    agentConnected:
      agentSocket?.readyState === WebSocket.OPEN,
    tvIp: tvInfo?.ip || null,
    tvName: tvInfo?.name || null,
    tvModel: tvInfo?.model || null
  });
});

// Descubrimiento
app.get("/api/discover", (req, res) => {
  res.json({
    success: true,
    televisions: tvConnected && tvInfo ? [tvInfo] : []
  });
});

// Conexión
app.post("/api/connect", (req, res) => {
  if (
    !agentSocket ||
    agentSocket.readyState !== WebSocket.OPEN ||
    !tvConnected
  ) {
    return res.status(503).json({
      error: "El agente o el televisor no están conectados"
    });
  }

  res.json({
    success: true,
    message: "Conectado al televisor"
  });
});

// Enviar comando
app.post("/api/key", (req, res) => {
  const { key } = req.body;

  if (!agentSocket || agentSocket.readyState !== WebSocket.OPEN) {
    return res.status(503).json({
      error: "El agente no está conectado"
    });
  }

  agentSocket.send(JSON.stringify({
    type: "key",
    key
  }));

  res.json({ success: true, key });
});

// Desconectar interfaz
app.post("/api/disconnect", (req, res) => {
  res.json({ success: true });
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`Universal Remote activo en puerto ${PORT}`);
});
