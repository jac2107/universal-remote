
const API = "";

async function api(endpoint, method = "GET", body = null) {
  const options = { method, headers: {} };

  if (body) {
    options.headers["Content-Type"] = "application/json";
    options.body = JSON.stringify(body);
  }

  const response = await fetch(API + endpoint, options);
  const data = await response.json();

  if (!response.ok) throw new Error(data.error || "Error");
  return data;
}

// Buscar televisores
async function buscarTV() {
  const estado = document.getElementById("estado");
  const lista = document.getElementById("televisores");

  estado.textContent = "Buscando televisores...";
  lista.innerHTML = "";

  try {
    const data = await api("/api/discover");

    if (!data.televisions.length) {
      estado.textContent = "No se encontraron televisores";
      return;
    }

    estado.textContent = "Selecciona tu televisor";

    data.televisions.forEach(tv => {
      const boton = document.createElement("button");
      boton.textContent = `${tv.name} - ${tv.model}`;
      boton.onclick = () => conectarTV(tv);
      lista.appendChild(boton);
    });
  } catch (error) {
    estado.textContent = error.message;
  }
}

// Conectar
async function conectarTV(tv) {
  const estado = document.getElementById("estado");

  estado.textContent = "Conectando...";

  try {
    await api("/api/connect", "POST", {
      ip: tv.ip,
      port: tv.port
    });

    estado.textContent = `Conectado a ${tv.model}`;

    document.getElementById("control").hidden = false;
    document.getElementById("televisores").hidden = true;
  } catch (error) {
    estado.textContent = error.message;
  }
}

// Enviar botones
async function enviarTecla(key) {
  try {
    await api("/api/key", "POST", { key });
  } catch (error) {
    document.getElementById("estado").textContent = error.message;
  }
}

// Botones de la interfaz
document.querySelectorAll("[data-key]").forEach(boton => {
  boton.addEventListener("click", () => {
    enviarTecla(boton.dataset.key);
  });
});

document.getElementById("buscar").addEventListener("click", buscarTV);

document.getElementById("desconectar").addEventListener("click", async () => {
  await api("/api/disconnect", "POST");
  document.getElementById("control").hidden = true;
  document.getElementById("televisores").hidden = false;
  document.getElementById("estado").textContent = "Desconectado";
});

buscarTV();
