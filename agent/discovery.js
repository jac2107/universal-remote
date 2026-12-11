
const os = require("os");
const http = require("http");
const https = require("https");
const { Client } = require("node-ssdp");

const TIMEOUT = 650;

function ipToLong(ip) {
  return ip.split(".").reduce(
    (v, n) => v * 256 + Number(n), 0
  ) >>> 0;
}

function longToIp(value) {
  return [
    value >>> 24 & 255,
    value >>> 16 & 255,
    value >>> 8 & 255,
    value & 255
  ].join(".");
}

function getLocalNetworkIPs() {
  const networks = [];

  for (const entries of Object.values(os.networkInterfaces())) {
    for (const info of entries || []) {
      if (info.family !== "IPv4" || info.internal || !info.netmask) {
        continue;
      }

      const ip = ipToLong(info.address);
      const mask = ipToLong(info.netmask);
      const network = (ip & mask) >>> 0;
      const broadcast = (network | (~mask >>> 0)) >>> 0;

      if (broadcast - network > 512) continue;

      for (let i = network + 1; i < broadcast; i++) {
        if (i !== ip) networks.push(longToIp(i));
      }
    }
  }

  return [...new Set(networks)];
}

function requestJSON(ip, port, secure) {
  return new Promise(resolve => {
    const transport = secure ? https : http;

    const request = transport.get({
      hostname: ip,
      port,
      path: "/api/v2/",
      rejectUnauthorized: false,
      timeout: TIMEOUT
    }, response => {
      let data = "";

      response.on("data", chunk => data += chunk);
      response.on("end", () => {
        try {
          resolve(JSON.parse(data));
        } catch {
          resolve(null);
        }
      });
    });

    request.on("timeout", () => {
      request.destroy();
      resolve(null);
    });

    request.on("error", () => resolve(null));
  });
}

async function verifySamsung(ip) {
  // Tu modelo utiliza 8001; comprobamos 8002 solo si hace falta.
  for (const port of [8001, 8002]) {
    const secure = port === 8002;
    const info = await requestJSON(ip, port, secure);

    if (!info) continue;

    const device = info.device || {};

    const isSamsung =
      String(info.type || "").toLowerCase().includes("samsung") ||
      String(device.type || "").toLowerCase().includes("samsung") ||
      String(device.OS || "").toLowerCase() === "tizen" ||
      String(info.name || "").toLowerCase().includes("samsung");

    if (!isSamsung) continue;

    return {
      ip,
      name: device.name || info.name || "Samsung Smart TV",
      model: device.modelName || device.model || "Samsung TV",
      port,
      secure,
      tokenAuth: device.TokenAuthSupport === "true"
    };
  }

  return null;
}

async function runLimited(items, limit, task) {
  const results = new Array(items.length);
  let index = 0;

  async function worker() {
    while (true) {
      const current = index++;
      if (current >= items.length) return;

      results[current] = await task(items[current]);
    }
  }

  await Promise.all(
    Array.from(
      { length: Math.min(limit, items.length) },
      () => worker()
    )
  );

  return results;
}

function discoverSSDP(timeout = 1200) {
  return new Promise(resolve => {
    const candidates = new Set();
    let client;
    let finished = false;

    const finish = () => {
      if (finished) return;
      finished = true;

      try {
        client?.stop();
      } catch {}

      resolve([...candidates]);
    };

    try {
      client = new Client();

      client.on("response", (headers, statusCode, rinfo) => {
        const location = headers.LOCATION || headers.location;

        if (location) {
          try {
            candidates.add(new URL(location).hostname);
          } catch {}
        }

        if (rinfo?.address) candidates.add(rinfo.address);
      });

      client.search("ssdp:all");
      setTimeout(finish, timeout);
    } catch {
      finish();
    }
  });
}

async function discoverSamsungTVs() {
  console.log("Buscando televisores Samsung...");

  const [ssdpIPs, networkIPs] = await Promise.all([
    discoverSSDP(),
    Promise.resolve(getLocalNetworkIPs())
  ]);

  const candidates = [...new Set([...ssdpIPs, ...networkIPs])];

  console.log(`Dispositivos por comprobar: ${candidates.length}`);

  const results = await runLimited(
    candidates,
    100,
    ip => verifySamsung(ip)
  );

  const televisions = results.filter(Boolean);

  const unique = [
    ...new Map(televisions.map(tv => [tv.ip, tv])).values()
  ];

  console.log(`Televisores encontrados: ${unique.length}`);

  return unique;
}

module.exports = { discoverSamsungTVs };
