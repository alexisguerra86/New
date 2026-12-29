// Worker de lectura de caja. Comprueba sesión y rol de administrador en Supabase,
// acepta solo el origen de la app, limita el tamaño y no guarda la foto.
import { MODELO, MAX_BYTES, PROMPT, limpiarRespuesta } from "./lectura.js";

function cabeceras(origen, permitido) {
  const h = { "Content-Type": "application/json", "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Authorization, Content-Type", Vary: "Origin" };
  if (origen && origen === permitido) h["Access-Control-Allow-Origin"] = origen;
  return h;
}
const json = (cuerpo, estado, h) => new Response(cuerpo === null ? null : JSON.stringify(cuerpo), { status: estado, headers: h });

export default {
  async fetch(request, env) {
    const origen = request.headers.get("Origin") || "";
    const h = cabeceras(origen, env.ORIGEN_APP);
    if (request.method === "OPTIONS") return json(null, 204, h);
    if (request.method !== "POST") return json({ error: "Método no permitido." }, 405, h);
    if (origen !== env.ORIGEN_APP) return json({ error: "Origen no permitido." }, 403, h);

    const token = (request.headers.get("Authorization") || "").replace(/^Bearer /, "").trim();
    if (!token) return json({ error: "Inicia sesión para usar la lectura." }, 401, h);

    // El rol se pide a Supabase con la sesión de quien llama: sin sesión válida no hay rol.
    const r = await fetch(`${env.SUPABASE_URL}/rest/v1/rpc/rol_actual`, {
      method: "POST",
      headers: { apikey: env.SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: "{}",
    });
    if (!r.ok) return json({ error: "Tu sesión no es válida. Vuelve a entrar." }, 401, h);
    const rol = await r.json();
    if (rol !== "administrador") return json({ error: "Tu rol no permite registrar juegos." }, 403, h);

    const foto = await request.arrayBuffer();
    if (foto.byteLength === 0 || foto.byteLength > MAX_BYTES) {
      return json({ error: "La foto es demasiado grande. Intenta con otra." }, 413, h);
    }

    try {
      // La foto se usa solo para esta respuesta: no se guarda en Supabase ni en el Worker.
      const salida = await env.AI.run(MODELO, { prompt: PROMPT, image: [...new Uint8Array(foto)], max_tokens: 400 });
      const limpio = limpiarRespuesta(salida?.response);
      if (limpio.error) return json({ error: limpio.error }, 422, h);
      return json(limpio, 200, h);
    } catch {
      return json({ error: "La lectura automática no está disponible ahora. Puedes registrar los datos a mano." }, 503, h);
    }
  },
};
