// Worker del sitio "¡A jugar!": sirve el sitio estático (out/) y la ruta POST /api/lectura.
// La lectura de cajas exige sesión y rol administrador en Supabase; la foto no se guarda.
import { limpiarRespuesta, MODELO, MAX_BYTES, PROMPT } from "./lectura.js";

const json = (cuerpo, estado) =>
  new Response(JSON.stringify(cuerpo), { status: estado, headers: { "Content-Type": "application/json", "Cache-Control": "no-store" } });

async function lectura(request, env) {
  const propio = new URL(request.url).origin;
  const origen = request.headers.get("Origin");
  if (request.method !== "POST") return json({ error: "Método no permitido." }, 405);
  if (origen && origen !== propio) return json({ error: "Origen no permitido." }, 403);

  const token = (request.headers.get("Authorization") || "").replace(/^Bearer /, "").trim();
  if (!token) return json({ error: "Inicia sesión para usar la lectura." }, 401);

  const r = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/rol_actual`, {
    method: "POST",
    headers: { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: "{}",
  });
  if (!r.ok) return json({ error: "Tu sesión no es válida. Vuelve a entrar." }, 401);
  if ((await r.json()) !== "administrador") return json({ error: "Tu rol no permite registrar juegos." }, 403);

  const foto = await request.arrayBuffer();
  if (foto.byteLength === 0 || foto.byteLength > MAX_BYTES) return json({ error: "La foto es demasiado grande. Intenta con otra." }, 413);
  try {
    const salida = await env.AI.run(MODELO, { prompt: PROMPT, image: [...new Uint8Array(foto)], max_tokens: 400 });
    const limpio = limpiarRespuesta(salida?.response);
    if (limpio.error) return json({ error: limpio.error }, 422);
    return json(limpio, 200);
  } catch {
    return json({ error: "La lectura automática no está disponible ahora. Puedes registrar los datos a mano." }, 503);
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/lectura" || url.pathname === "/api/lectura/") return lectura(request, env);
    return env.ASSETS.fetch(request);
  },
};
