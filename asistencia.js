// 1. URL DE TU GOOGLE APPS SCRIPT:
const URL_GOOGLE_SHEETS = "https://script.google.com/macros/s/AKfycbwERS5YeGbFEjLxPPw7Pmvjmp-_B4VeOAL4nvFe6G3wILVcHaPRfUsywVVGzEJhvHWN4w/exec";

// 2. CONFIGURACIÓN DEL CAMPUS:
const DOMINIO_PERMITIDO = "@tua.edu.mx";
const LAT_CAMPUS = 25.786244;
const LON_CAMPUS = -100.321317;
const RADIO_MAXIMO_METROS = 250;

let ubicacionValida = false;
let coordsActuales = null;

if ("serviceWorker" in navigator) {
  navigator.serviceWorker.register("sw.js").catch(err => console.log(err));
}

const badgeRed = document.getElementById("estado-red");
function actualizarEstadoRed() {
  if (navigator.onLine) {
    badgeRed.textContent = "En línea";
    badgeRed.className = "badge online";
    sincronizarPendientes();
  } else {
    badgeRed.textContent = "Sin internet (Modo Offline activo)";
    badgeRed.className = "badge offline";
  }
}
window.addEventListener("online", actualizarEstadoRed);
window.addEventListener("offline", actualizarEstadoRed);

function calcularDistanciaMetros(lat1, lon1, lat2, lon2) {
  const R = 6371e3;
  const rad = Math.PI / 180;
  const dLat = (lat2 - lat1) * rad;
  const dLon = (lon2 - lon1) * rad;
  const a = Math.sin(dLat / 2) ** 2 +
            Math.cos(lat1 * rad) * Math.cos(lat2 * rad) * Math.sin(dLon / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

document.getElementById("btn-ubicacion").addEventListener("click", () => {
  const info = document.getElementById("info-ubicacion");
  info.textContent = "Obteniendo coordenadas GPS en tiempo real...";

  navigator.geolocation.getCurrentPosition(
    (pos) => {
      const { latitude, longitude } = pos.coords;
      const distancia = calcularDistanciaMetros(latitude, longitude, LAT_CAMPUS, LON_CAMPUS);

      if (distancia <= RADIO_MAXIMO_METROS) {
        ubicacionValida = true;
        coordsActuales = { latitude, longitude };
        info.textContent = `✅ Ubicación verificada (a ${Math.round(distancia)} m del campus)`;
        document.getElementById("btn-registrar").disabled = false;
      } else {
        ubicacionValida = false;
        document.getElementById("btn-registrar").disabled = true;
        info.textContent = `❌ Estás fuera del plantel (a ${Math.round(distancia)} m). Activa Wi-Fi y Ubicación Precisa.`;
      }
    },
    (err) => {
      ubicacionValida = false;
      document.getElementById("btn-registrar").disabled = true;
      if (err.code === err.TIMEOUT) {
        info.textContent = "❌ Tardó demasiado en ubicar. Acércate a una ventana o activa el Wi-Fi e intenta de nuevo.";
      } else {
        info.textContent = "❌ Activa el GPS de tu teléfono y concede permiso de Ubicación Precisa.";
      }
    },
    { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 }
  );
});

document.getElementById("form-asistencia").addEventListener("submit", async (e) => {
  e.preventDefault();
  const correo = document.getElementById("correo").value.trim().toLowerCase();
  const carrera = document.getElementById("carrera").value;
  const modalidad = document.getElementById("modalidad").value;
  const mensaje = document.getElementById("mensaje");

  if (!correo.endsWith(DOMINIO_PERMITIDO)) {
    mensaje.textContent = `❌ Debes usar tu correo institucional (${DOMINIO_PERMITIDO})`;
    return;
  }
  if (!carrera) {
    mensaje.textContent = "❌ Selecciona tu carrera.";
    return;
  }
  if (!modalidad) {
    mensaje.textContent = "❌ Selecciona tu modalidad o turno.";
    return;
  }
  if (!ubicacionValida || !coordsActuales) return;

  const registro = {
    correo,
    carrera,
    modalidad,
    latitud: coordsActuales.latitude,
    longitud: coordsActuales.longitude
  };

  guardarEnCola(registro);
  document.getElementById("form-asistencia").reset();
  document.getElementById("info-ubicacion").textContent = "Ubicación pendiente de verificar.";
  document.getElementById("btn-registrar").disabled = true;
  ubicacionValida = false;
  coordsActuales = null;

  if (navigator.onLine) {
    mensaje.textContent = "Enviando asistencia a Google Sheets...";
    await sincronizarPendientes();
    mensaje.textContent = "✅ Asistencia registrada en Google Sheets.";
  } else {
    mensaje.textContent = "💾 Sin conexión: Asistencia guardada en tu teléfono. Se enviará sola al tener internet.";
  }
});

function guardarEnCola(registro) {
  const cola = JSON.parse(localStorage.getItem("asistencias_tua") || "[]");
  cola.push(registro);
  localStorage.setItem("asistencias_tua", JSON.stringify(cola));
  actualizarContador();
}

function actualizarContador() {
  const cola = JSON.parse(localStorage.getItem("asistencias_tua") || "[]");
  document.getElementById("contador-offline").textContent = cola.length;
}

async function sincronizarPendientes() {
  const cola = JSON.parse(localStorage.getItem("asistencias_tua") || "[]");
  if (cola.length === 0 || !URL_GOOGLE_SHEETS.startsWith("http")) return;

  const restantes = [];
  for (const item of cola) {
    try {
      await fetch(URL_GOOGLE_SHEETS, {
        method: "POST",
        mode: "no-cors",
        headers: { "Content-Type": "text/plain;charset=utf-8" },
        body: JSON.stringify(item)
      });
    } catch (error) {
      restantes.push(item);
    }
  }
  localStorage.setItem("asistencias_tua", JSON.stringify(restantes));
  actualizarContador();
}

actualizarEstadoRed();
actualizarContador();
