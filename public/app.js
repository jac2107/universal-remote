
async function connectTV() {
  const ip = document.getElementById("tvIp").value.trim();
  const status = document.getElementById("status");

  status.textContent = "Conectando...";

  try {
    const response = await fetch("/api/connect", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ip })
    });

    const result = await response.json();

    if (!response.ok) throw new Error(result.error);

    status.textContent = result.message;
  } catch (error) {
    status.textContent = error.message;
  }
}

async function sendKey(key) {
  try {
    const response = await fetch("/api/key", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ key })
    });

    const result = await response.json();

    if (!response.ok) alert(result.error);
  } catch (error) {
    alert("No se pudo enviar el comando");
  }
}
