
const WebSocket = require("ws");
const { discoverSamsungTVs } = require("./discovery");

const SERVER_URL = process.env.REMOTE_SERVER || "ws://localhost:3000/agent";
const TOKEN = process.env.REMOTE_TOKEN;

const RECONNECT_DELAY = 5000;

let cloudSocket = null;
let tvSocket = null;
let tvInfo = null;
let reconnectTimer = null;

const allowedKeys = [
  "KEY_UP", "KEY_DOWN", "KEY_LEFT", "KEY_RIGHT",
  "KEY_ENTER", "KEY_RETURN", "KEY_HOME",
  "KEY_VOLUP", "KEY_VOLDOWN", "KEY_MUTE",
  "KEY_CHUP", "KEY_CHDOWN", "KEY_POWER",
  "KEY_POWEROFF", "KEY_PLAY", "KEY_PAUSE", "KEY_EXIT"
];

function sendStatus() {
  if (cloudSocket?.readyState === WebSocket.OPEN) {
    cloudSocket.send(JSON.stringify({
      type: "status",
      connected: tvSocket?.readyState === WebSocket.OPEN,
      tv: tvInfo
    }));
  }
}

async function connectTV() {
  if (tvSocket?.readyState === WebSocket.OPEN) return;

  console.log("Buscando televisor...");

  const televisions = await discoverSamsungTVs();

  if (!televisions.length) {
    console.log("No se encontró ningún Samsung.");
    sendStatus();
    return;
  }

  tvInfo = televisions[0];

  const protocol = tvInfo.secure ? "wss" : "ws";
  const name = Buffer.from("UniversalRemote").toString("base64");

  const url =
    `${protocol}://${tvInfo.ip}:${tvInfo.port}` +
    `/api/v2/channels/samsung.remote.control?name=${encodeURIComponent(name)}`;

  console.log("Conectando con:", tvInfo.model);

  const socket = new WebSocket(url, {
    rejectUnauthorized: false
  });

  tvSocket = socket;

  socket.on("open", () => {
    console.log("¡Samsung conectado!");
    sendStatus();
  });

  socket.on("message", data => {
    try {
      const message = JSON.parse(data.toString());

      if (message.event === "ms.channel.connect") {
        console.log("Conexión autorizada por el Samsung.");
        sendStatus();
      }
    } catch {}
  });

  socket.on("close", () => {
    console.log("Conexión con TV cerrada.");

    if (tvSocket === socket) {
      tvSocket = null;
    }

    sendStatus();
  });

  socket.on("error", error => {
    console.error("Error TV:", error.message);
  });
}

function connectCloud() {
  if (!TOKEN) {
    console.error("Falta configurar REMOTE_TOKEN.");
    process.exit(1);
  }

  console.log("Conectando con el servidor...");

  cloudSocket = new WebSocket(
    `${SERVER_URL}?token=${encodeURIComponent(TOKEN)}`
  );

  cloudSocket.on("open", async () => {
    console.log("¡Conectado al servidor!");
    await connectTV();
  });

  cloudSocket.on("message", async data => {
    try {
      const message = JSON.parse(data.toString());

      if (message.type === "key") {
        if (!allowedKeys.includes(message.key)) return;

        if (tvSocket?.readyState === WebSocket.OPEN) {
          tvSocket.send(JSON.stringify({
            method: "ms.remote.control",
            params: {
              Cmd: "Click",
              DataOfCmd: message.key,
              Option: "false",
              TypeOfRemote: "SendRemoteKey"
            }
          }));
        } else {
          console.log("TV desconectado. No se envió:", message.key);
        }
      }
    } catch (error) {
      console.error("Error procesando orden:", error.message);
    }
  });

  cloudSocket.on("close", () => {
    console.log("Servidor desconectado. Reintentando...");
    clearTimeout(reconnectTimer);
    reconnectTimer = setTimeout(connectCloud, RECONNECT_DELAY);
  });

  cloudSocket.on("error", error => {
    console.error("Error del servidor:", error.message);
  });
}

connectCloud();
