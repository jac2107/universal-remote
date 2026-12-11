
const WebSocket = require("ws");

const COMMANDS = {
  POWER: "KEY_POWER",
  POWEROFF: "KEY_POWEROFF",
  UP: "KEY_UP",
  DOWN: "KEY_DOWN",
  LEFT: "KEY_LEFT",
  RIGHT: "KEY_RIGHT",
  OK: "KEY_ENTER",
  BACK: "KEY_RETURN",
  HOME: "KEY_HOME",
  EXIT: "KEY_EXIT",
  VOL_UP: "KEY_VOLUP",
  VOL_DOWN: "KEY_VOLDOWN",
  MUTE: "KEY_MUTE",
  CHANNEL_UP: "KEY_CHUP",
  CHANNEL_DOWN: "KEY_CHDOWN",
  PLAY: "KEY_PLAY",
  PAUSE: "KEY_PAUSE",
  STOP: "KEY_STOP",
  REWIND: "KEY_REWIND",
  FAST_FORWARD: "KEY_FF",
  MENU: "KEY_MENU",
  SOURCE: "KEY_SOURCE",
  GUIDE: "KEY_GUIDE",
  INFO: "KEY_INFO"
};

class SamsungRemote {
  constructor(tv) {
    this.tv = tv;
    this.socket = null;
  }

  connect() {
    return new Promise((resolve, reject) => {
      const protocol = this.tv.secure ? "wss" : "ws";
      const name = Buffer.from("UniversalRemote").toString("base64");

      const url =
        `${protocol}://${this.tv.ip}:${this.tv.port}` +
        `/api/v2/channels/samsung.remote.control` +
        `?name=${encodeURIComponent(name)}`;

      this.socket = new WebSocket(url, {
        rejectUnauthorized: false,
        handshakeTimeout: 10000
      });

      this.socket.once("open", () => resolve(true));
      this.socket.once("error", reject);

      this.socket.on("message", data => {
        try {
          const message = JSON.parse(data.toString());

          if (message.event) {
            console.log("Samsung:", message.event);
          }
        } catch {}
      });
    });
  }

  send(command) {
    const key = COMMANDS[command];

    if (!key) {
      throw new Error("Comando no reconocido");
    }

    if (!this.socket || this.socket.readyState !== WebSocket.OPEN) {
      throw new Error("Televisor desconectado");
    }

    this.socket.send(JSON.stringify({
      method: "ms.remote.control",
      params: {
        Cmd: "Click",
        DataOfCmd: key,
        Option: "false",
        TypeOfRemote: "SendRemoteKey"
      }
    }));

    return true;
  }

  disconnect() {
    if (this.socket) {
      this.socket.close();
      this.socket = null;
    }
  }
}

module.exports = {
  SamsungRemote,
  COMMANDS
};
