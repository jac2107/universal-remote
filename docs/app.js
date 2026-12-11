const TV_IP = "192.168.1.12";
const TV_PORT = 8001;
const APP_NAME = btoa("UniversalRemoteWeb");

let socket = null;

function vibrar() {
  if (navigator.vibrate) navigator.vibrate(12);
}

function wsUrl() {
  return `ws://${TV_IP}:${TV_PORT}/api/v2/channels/samsung.remote.control?name=${APP_NAME}`;
}

function conectarTV() {
  const estado = document.getElementById("estado");
  estado.textContent = "Conectando...";

  socket = new WebSocket(wsUrl());

  socket.onopen = () => {
    estado.textContent = "Conectado";
    document.getElementById("control").hidden = false;
    document.getElementById("televisores").hidden = true;
  };

  socket.onmessage = (event) => {
    try {
      const msg = JSON.parse(event.data);
      if (msg.event === "ms.channel.connect") {
        estado.textContent = "Conectado";
      }
    } catch (e) { /* ignorar mensajes no-JSON */ }
  };

  socket.onerror = () => {
    estado.textContent = "Error: ¿mismo Wi-Fi que el TV?";
  };

  socket.onclose = () => {
    estado.textContent = "Desconectado";
    document.getElementById("control").hidden = true;
    document.getElementById("televisores").hidden = false;
  };
}

function enviarTecla(key) {
  vibrar();

  if (!socket || socket.readyState !== WebSocket.OPEN) {
    document.getElementById("estado").textContent = "No conectado";
    return;
  }

  const comando = {
    method: "ms.remote.control",
    params: {
      Cmd: "Click",
      DataOfCmd: key,
      Option: "false",
      TypeOfRemote: "SendRemoteKey"
    }
  };

  socket.send(JSON.stringify(comando));
}

document.querySelectorAll("[data-key]").forEach(boton => {
  boton.addEventListener("click", () => {
    enviarTecla(boton.dataset.key);
  });
});

document.getElementById("buscar").addEventListener("click", () => {
  vibrar();
  conectarTV();
});

document.getElementById("desconectar").addEventListener("click", () => {
  vibrar();
  if (socket) socket.close();
});

conectarTV();