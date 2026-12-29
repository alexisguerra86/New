// Pruebas SIMULADAS de functions/api/lectura.js: Supabase y Workers AI son falsos.
import assert from "node:assert/strict";
import { onRequestPost, limpiarRespuesta } from "../functions/api/lectura.js";

const env = (respuestaIA, { rol = "administrador", iaFalla = false } = {}) => ({
  NEXT_PUBLIC_SUPABASE_URL: "https://ejemplo.supabase.co",
  NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-falsa",
  AI: { run: async () => { if (iaFalla) throw new Error("cuota"); return { response: respuestaIA }; } },
  _rol: rol,
});
globalThis.fetch = async (url, opts) => {
  const rol = globalThis.__rol;
  if (!url.endsWith("/rest/v1/rpc/rol_actual")) throw new Error("url inesperada");
  if (opts.headers.Authorization === "Bearer invalido") return new Response("no", { status: 401 });
  return new Response(JSON.stringify(rol), { status: 200 });
};
const pedir = (e, { token = "Bearer valido", origen = "https://a-jugar-semillero.pages.dev", bytes = 1000, rol = "administrador", iaFalla = false, ia = '{"nombre":"Catán","autores":["K. Teuber"]}' } = {}) => {
  globalThis.__rol = rol;
  const h = { Authorization: token };
  if (origen) h.Origin = origen;
  const req = new Request("https://a-jugar-semillero.pages.dev/api/lectura", { method: "POST", headers: h, body: new Uint8Array(bytes) });
  return onRequestPost({ request: req, env: env(ia, { rol, iaFalla }) });
};

let r = await pedir({});
assert.equal(r.status, 200); assert.equal((await r.json()).datos.nombre, "Catán");
r = await pedir({}, { origen: "https://otro.ejemplo" }); assert.equal(r.status, 403);
r = await pedir({}, { token: "Bearer invalido" }); assert.equal(r.status, 401);
r = await pedir({}, { token: "" }); assert.equal(r.status, 401);
r = await pedir({}, { rol: "mediador" }); assert.equal(r.status, 403);
r = await pedir({}, { bytes: 2_000_000 }); assert.equal(r.status, 413);
r = await pedir({}, { iaFalla: true }); assert.equal(r.status, 503);
r = await pedir({}, { ia: "sin json" }); assert.equal(r.status, 422);
assert.equal(limpiarRespuesta('{"nombre":"  ","edad_min":"doce"}').datos.nombre, null);
console.log("OK: pruebas simuladas de la Function pasaron (10 casos)");
