
const WebSocket = require("ws");
const readline = require("readline");
const { discoverSamsungTVs } = require("./discovery");

const commands = {
  arriba: "KEY_UP",
  abajo: "KEY_DOWN",
  izquierda: "KEY_LEFT",
  derecha: "KEY_RIGHT",
  ok: "KEY_ENTER",
  atras: "KEY_RETURN",
  inicio: "KEY_HOME",
  volumenmas: "KEY_VOLUP",
  volumenmenos: "KEY_VOLDOWN",
  silencio: "KEY_MUTE",
  canalmas: "KEY_CHUP",
  canalmenos: "KEY_CHDOWN",
  play: "KEY_PLAY",
  pausa: "KEY_PAUSE",
  salir: "KEY_EXIT"
};

async function main() {
  console.log("Buscando televisores Samsung...");

  const televisions = await discoverSamsungTVs();

  if (televisions.length === 0) {
    console.log("No se encontraron televisores.");
    return;
  }

  const tv = televisions[0];

  console.log("\nTelevisor:", tv.name);
  console.log("Modelo:", tv.model);
  console.log("Conectando...");

  const protocol = tv.secure ? "wss" : "ws";
  const name = Buffer.from("UniversalRemote").toString("base64");

  const url =
    `${protocol}://${tv.ip}:${tv.port}` +
    `/api/v2/channels/samsung.remote.control` +
    `?name=${encodeURIComponent(name)}`;

  const socket = new WebSocket(url, {
    rejectUnauthorized: false
  });

  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout
  });

  socket.on("open", () => {
    console.log("\n¡Conectado al Samsung!");
    console.log("\nComandos disponibles:");

    Object.keys(commands).forEach(command => {
      console.log(" -", command);
    });

    console.log("\nEscribe un comando o 'ayuda'.");
    rl.setPrompt("Universal Remote > ");
    rl.prompt();
  });

  socket.on("message", data => {
    try {
      const message = JSON.parse(data.toString());

      if (message.event === "ms.channel.connect") {
        console.log("\nAutorización de conexión confirmada.");
      }
    } catch {
      console.log("Mensaje recibido:", data.toString());
    }
  });

  socket.on("error", error => {
    console.error("\nError:", error.message);
  });

  socket.on("close", () => {
    console.log("\nConexión cerrada.");
    rl.close();
  });

  rl.on("line", input => {
    const command = input.trim().toLowerCase();

    if (command === "ayuda") {
      console.log("Comandos:", Object.keys(commands).join(", "));
    } else if (command === "desconectar") {
      socket.close();
      rl.close();
      return;
    } else if (commands[command]) {
      if (socket.readyState !== WebSocket.OPEN) {
        console.log("El televisor no está conectado.");
      } else {
        socket.send(JSON.stringify({
          method: "ms.remote.control",
          params: {
            Cmd: "Click",
            DataOfCmd: commands[command],
            Option: "false",
            TypeOfRemote: "SendRemoteKey"
          }
        }));

        console.log("Enviado:", commands[command]);
      }
    } else {
      console.log("Comando desconocido. Escribe 'ayuda'.");
    }

    rl.prompt();
  });
}

main().catch(console.error);
