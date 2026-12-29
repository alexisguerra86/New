// Lógica compartida de la lectura de cajas: prompt y limpieza de la respuesta del modelo.
// Modelo configurable. Llama 3.2 Vision exige aceptar licencia ("agree", código 5016).
// Mistral Small 3.1 no lo exige según su documentación.
export const MODELO = "@cf/mistralai/mistral-small-3.1-24b-instruct";
export const MAX_BYTES = 1_500_000;
export const PROMPT = [
  "Mira la foto de la caja de un juego de mesa.",
  "Responde SOLO con un objeto JSON con estas claves:",
  "nombre, editorial, autores (lista de textos), edad_min, edad_max, jugadores_min, jugadores_max, duracion_min_minutos.",
  "Usa null para cualquier dato que no se lea claramente en la caja. No inventes datos ni reglas.",
  "No describas personas que aparezcan en la foto.",
].join(" ");
const TEXTOS = ["nombre", "editorial"];
const NUMEROS = ["edad_min", "edad_max", "jugadores_min", "jugadores_max", "duracion_min_minutos"];

export function limpiarRespuesta(texto) {
  const t = String(texto ?? "");
  const ini = t.indexOf("{");
  const fin = t.lastIndexOf("}");
  if (ini < 0 || fin <= ini) return { error: "La lectura no devolvió datos utilizables." };
  let bruto;
  try { bruto = JSON.parse(t.slice(ini, fin + 1)); }
  catch { return { error: "La lectura no devolvió datos utilizables." }; }
  const salida = {};
  for (const k of TEXTOS) salida[k] = typeof bruto[k] === "string" && bruto[k].trim() ? bruto[k].trim().slice(0, 200) : null;
  salida.autores = Array.isArray(bruto.autores)
    ? bruto.autores.filter((a) => typeof a === "string" && a.trim()).map((a) => a.trim().slice(0, 100)).slice(0, 10)
    : [];
  for (const k of NUMEROS) {
    const n = Number(bruto[k]);
    salida[k] = Number.isInteger(n) && n > 0 && n < 1000 ? n : null;
  }
  return { datos: salida };
}
