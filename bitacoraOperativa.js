// ===============================
// FUNCIONES AUXILIARES
// ===============================
function getRequiredElement(id) {
  const el = document.getElementById(id);
  if (!el) {
    throw new Error("No existe el elemento: " + id);
  }
  return el;
}

function escapeHTML(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function fileToDataURL(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      resolve("");
      return;
    }

    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ""));
    reader.onerror = () => reject(new Error("No se pudo leer la foto seleccionada"));
    reader.readAsDataURL(file);
  });
}

async function actualizarActividadOperativa(id, patch) {
  const db = await window.initDB();
  const tx = db.transaction("bitacora_operativa", "readwrite");
  const store = tx.objectStore("bitacora_operativa");

  return new Promise((resolve, reject) => {
    const getReq = store.get(id);

    getReq.onsuccess = function () {
      const registro = getReq.result;
      if (!registro) {
        reject(new Error("No se encontró la actividad para actualizar"));
        return;
      }

      const updateReq = store.put({ ...registro, ...patch });
      updateReq.onsuccess = () => resolve();
      updateReq.onerror = (e) => reject(e.target?.error || new Error("Error actualizando actividad"));
    };

    getReq.onerror = (e) => reject(e.target?.error || new Error("Error leyendo actividad"));
  });
}

// ===============================
// REGISTRAR ACTIVIDAD OPERATIVA
// ===============================
async function registrarBitacoraOperativa() {
  try {
    const db = await window.initDB();

    const responsable = getRequiredElement("responsable").value.trim();
    const actividad = getRequiredElement("actividad").value.trim();
    const observaciones = getRequiredElement("observaciones").value.trim();
    const fotoInput = document.getElementById("fotoActividad");

    if (!responsable || !actividad) {
      alert("Completa responsable y actividad");
      return;
    }

    const fotoArchivo = fotoInput?.files?.[0] ?? null;
    const fotoDataUrl = await fileToDataURL(fotoArchivo);

    const registro = {
      responsable,
      actividad,
      observaciones,
      fotoDataUrl,
      fotoNombre: fotoArchivo?.name || "",
      completada: false,
      fecha: new Date().toISOString(),
      fechaCompletada: null,
    };

    const tx = db.transaction("bitacora_operativa", "readwrite");
    const store = tx.objectStore("bitacora_operativa");
    const request = store.add(registro);

    request.onsuccess = function () {
      alert("Actividad registrada correctamente");

      getRequiredElement("responsable").value = "";
      getRequiredElement("actividad").value = "";
      getRequiredElement("observaciones").value = "";
      if (fotoInput) {
        fotoInput.value = "";
      }

      cargarBitacoraOperativa();
    };

    request.onerror = function (e) {
      console.error("Error guardando actividad", e.target.error);
      alert("Error guardando actividad");
    };
  } catch (error) {
    console.error(error);
    alert("Error registrando actividad");
  }
}

// ===============================
// CAMBIAR ESTADO DE CHECKLIST
// ===============================
async function marcarActividadOperativa(id, completada) {
  try {
    await actualizarActividadOperativa(id, {
      completada,
      fechaCompletada: completada ? new Date().toISOString() : null,
    });

    await cargarBitacoraOperativa();
  } catch (error) {
    console.error("Error actualizando estado de actividad", error);
    alert("No se pudo actualizar el estado de la actividad");
  }
}

// ===============================
// CARGAR HISTORIAL
// ===============================
async function cargarBitacoraOperativa() {
  try {
    const db = await window.initDB();

    const tx = db.transaction("bitacora_operativa", "readonly");
    const store = tx.objectStore("bitacora_operativa");
    const request = store.getAll();

    request.onsuccess = function () {
      const registros = request.result;
      const area = document.getElementById("historialOperativo");

      if (!area) return;

      if (!registros || registros.length === 0) {
        area.innerHTML = "No hay registros";
        return;
      }

      let html = "";

      registros
        .sort((a, b) => new Date(b.fecha) - new Date(a.fecha))
        .forEach((r) => {
          const fecha = new Date(r.fecha).toLocaleString();
          const fechaCompletada = r.fechaCompletada
            ? new Date(r.fechaCompletada).toLocaleString()
            : "-";
          const checked = r.completada ? "checked" : "";
          const fotoHtml = r.fotoDataUrl
            ? `<div style="margin-top:8px"><img src="${r.fotoDataUrl}" alt="Foto actividad ${escapeHTML(
                r.actividad || ""
              )}" style="max-width:220px;max-height:220px;border-radius:8px;border:1px solid #ddd" /><br><small>${escapeHTML(
                r.fotoNombre || "Foto adjunta"
              )}</small></div>`
            : "";

          html += `
<div class="card" style="margin-bottom:12px;${r.completada ? "opacity:.75;" : ""}">
  <strong>${fecha}</strong><br><br>
  Responsable: ${escapeHTML(r.responsable || "-")}<br>
  Actividad: ${escapeHTML(r.actividad || "-")}<br>
  Observaciones: ${escapeHTML(r.observaciones || "-")}<br>
  Fecha de cierre: ${fechaCompletada}
  ${fotoHtml}
  <div style="margin-top:10px;padding:8px;border:1px dashed #ccc;border-radius:8px;display:inline-flex;align-items:center;gap:8px;">
    <input type="checkbox" data-id="${r.id}" class="chkActividadOperativa" ${checked} />
    <strong>${r.completada ? "✅ Completada" : "🕒 Pendiente"}</strong>
  </div>
</div>`;
        });

      area.innerHTML = html;

      area.querySelectorAll(".chkActividadOperativa").forEach((input) => {
        input.addEventListener("change", async (event) => {
          const id = Number(event.target.dataset.id);
          const completada = Boolean(event.target.checked);
          await marcarActividadOperativa(id, completada);
        });
      });
    };
  } catch (error) {
    console.error("Error cargando historial operativo", error);
  }
}

// ===============================
// AUTO CARGAR
// ===============================
document.addEventListener("DOMContentLoaded", function () {
  setTimeout(function () {
    cargarBitacoraOperativa();
  }, 600);
});

// ===============================
// EXPORTAR FUNCIONES
// ===============================
window.registrarBitacoraOperativa = registrarBitacoraOperativa;
window.cargarBitacoraOperativa = cargarBitacoraOperativa;
window.marcarActividadOperativa = marcarActividadOperativa;
