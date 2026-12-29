// Worker del sitio "¡A jugar!": sirve el sitio estático (out/) y la ruta POST /api/lectura.
// La lectura de cajas exige sesión y rol administrador en Supabase; la foto no se guarda.
import { limpiarRespuesta, MODELO, MAX_BYTES, PROMPT } from "./lectura.js";
import { buscarWikidata, buscarBgg, LimiteWikidata } from "./buscar.js";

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
  let salida;
  try {
    salida = await env.AI.run(MODELO, {
      messages: [
        { role: "system", content: PROMPT },
        { role: "user", content: [
          { type: "text", text: "Lee los datos de esta caja." },
          { type: "image_url", image_url: { url: "data:image/jpeg;base64," + base64(foto) } },
        ] },
      ],
      max_tokens: 400,
    });
  } catch (e) {
    return json({ error: "La lectura automática no está disponible ahora. Puedes registrar los datos a mano.", codigo: "IA-01", detalle: detalleError(e) }, 503);
  }
  const limpio = limpiarRespuesta(salida?.response);
  if (limpio.error) return json({ error: limpio.error, codigo: "IA-02" }, 422);
  return json(limpio, 200);
}

// Imagen en base64 (en trozos para no pasar el límite de argumentos).
function base64(buf) {
  const bytes = new Uint8Array(buf);
  let texto = "";
  for (let i = 0; i < bytes.length; i += 8192) texto += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(texto);
}

// Mensaje corto del error del modelo (sin datos de la foto ni del usuario).
function detalleError(e) {
  return String(e?.message ?? e ?? "").replace(/\s+/g, " ").slice(0, 160);
}

// Diagnóstico para el administrador: prueba la IA con un texto corto (sin foto).
async function diagnostico(request, env) {
  const token = (request.headers.get("Authorization") || "").replace(/^Bearer /, "").trim();
  if (!token) return json({ error: "Inicia sesión." }, 401);
  const r = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/rol_actual`, {
    method: "POST",
    headers: { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: "{}",
  });
  if (!r.ok || (await r.json()) !== "administrador") return json({ error: "Solo administradores." }, 403);
  try {
    await env.AI.run(MODELO, { messages: [{ role: "user", content: "Responde con la palabra OK." }], max_tokens: 5 });
    return json({ ok: true, mensaje: "La IA respondió. El problema no es la conexión." }, 200);
  } catch (e) {
    return json({ ok: false, codigo: "IA-DIAG", detalle: detalleError(e) }, 503);
  }
}

// Búsqueda de datos en fuentes públicas (solo administradores). Nada se inventa.
async function buscar(request, env) {
  if (request.method !== "POST") return json({ error: "Método no permitido." }, 405);
  const token = (request.headers.get("Authorization") || "").replace(/^Bearer /, "").trim();
  if (!token) return json({ error: "Inicia sesión." }, 401);
  const r = await fetch(`${env.NEXT_PUBLIC_SUPABASE_URL}/rest/v1/rpc/rol_actual`, {
    method: "POST",
    headers: { apikey: env.NEXT_PUBLIC_SUPABASE_ANON_KEY, Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
    body: "{}",
  });
  if (!r.ok || (await r.json()) !== "administrador") return json({ error: "Tu rol no permite buscar datos." }, 403);
  const cuerpo = await request.json().catch(() => ({}));
  const nombre = String(cuerpo.nombre ?? "").trim().slice(0, 120);
  if (nombre.length < 3) return json({ error: "Escribe al menos 3 letras del nombre." }, 422);
  const [wd, bgg] = await Promise.allSettled([buscarWikidata(nombre), buscarBgg(nombre, env.BGG_TOKEN)]);
  const resultados = [...(bgg.status === "fulfilled" ? bgg.value : []), ...(wd.status === "fulfilled" ? wd.value : [])];
  const aviso = wd.status === "rejected" && wd.reason instanceof LimiteWikidata
    ? { error: "Wikidata está ocupado. Intenta en unos minutos o escribe los datos a mano.", codigo: wd.reason.codigo, espera_segundos: Number(wd.reason.espera) || null }
    : null;
  if (!resultados.length && aviso) return json(aviso, 503);
  return json({ resultados, bgg_activo: Boolean(env.BGG_TOKEN), ...(aviso ? { aviso } : {}) }, 200);
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === "/api/lectura" || url.pathname === "/api/lectura/") return lectura(request, env);
    if (url.pathname === "/api/buscar" || url.pathname === "/api/buscar/") return buscar(request, env);
    if (url.pathname === "/api/lectura/diagnostico" || url.pathname === "/api/lectura/diagnostico/") return diagnostico(request, env);
    return env.ASSETS.fetch(request);
  },
};
