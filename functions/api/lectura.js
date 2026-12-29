// Pages Function: POST /api/lectura. Lee la foto de una caja con Workers AI.
// - Solo administradores con sesión de Supabase (se consulta rol_actual con su token).
// - Solo desde el mismo sitio. Tamaño máximo 1,5 MB.
// - La foto no se guarda: se usa para esta respuesta y se descarta.
// Modelo: @cf/meta/llama-3.2-11b-vision-instruct (aceptar licencia con una llamada {"prompt":"agree"} la primera vez).

const MODELO = "@cf/meta/llama-3.2-11b-vision-instruct";
const MAX_BYTES = 1_500_000;
const PROMPT = [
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
  for (const k of TEXTOS) {
    salida[k] = typeof bruto[k] === "string" && bruto[k].trim() ? bruto[k].trim().slice(0, 200) : null;
  }
  salida.autores = Array.isArray(bruto.autores)
    ? bruto.autores.filter((a) => typeof a === "string" && a.trim()).map((a) => a.trim().slice(0, 100)).slice(0, 10)
    : [];
  for (const k of NUMEROS) {
    const n = Number(bruto[k]);
    salida[k] = Number.isInteger(n) && n > 0 && n < 1000 ? n : null;
  }
  return { datos: salida };
}

const json = (cuerpo, estado) =>
  new Response(JSON.stringify(cuerpo), { status: estado, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

export async function onRequestPost({ request, env }) {
  const propio = new URL(request.url).origin;
  const origen = request.headers.get("Origin");
  if (origen && origen !== propio) return json({ error: "Origen no permitido." }, 403);

  const token = (request.headers.get("Authorization") || "").replace(/^Bearer /, "").trim();
  if (!token) return json({ error: "Inicia sesión para usar la lectura." }, 401);

  const r = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/rol_actual`, {
    method: "POST",
    headers: { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: "{}",
  });
  if (!r.ok) return json({ error: "Tu sesión no es válida. Vuelve a entrar." }, 401);
  const rol = await r.json();
  if (rol !== "administrador") return json({ error: "Tu rol no permite registrar juegos." }, 403);

  const foto = await request.arrayBuffer();
  if (foto.byteLength === 0 || foto.byteLength > MAX_BYTES) {
    return json({ error: "La foto es demasiado grande. Intenta con otra." }, 413);
  }
  try {
    const salida = await env.AI.run(MODELO, { prompt: PROMPT, image: [...new Uint8Array(foto)], max_tokens: 400 });
    const limpio = limpiarRespuesta(salida?.response);
    if (limpio.error) return json({ error: limpio.error }, 422);
    return json(limpio, 200);
  } catch {
    return json({ error: "La lectura automática no está disponible ahora. Puedes registrar los datos a mano." }, 503);
  }
}
