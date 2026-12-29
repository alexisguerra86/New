// Pruebas SIMULADAS de worker.js: Supabase, Workers AI y activos estáticos son falsos.
import assert from "node:assert/strict";
import worker from "../worker.js";
import { limpiarRespuesta } from "../lectura.js";

const ORIGEN = "https://a-jugar-semillero.example.workers.dev";
let rolFalso = "administrador", iaFalla = false, iaTexto = '{"nombre":"Catán","autores":["K. Teuber"]}';
globalThis.fetch = async (url, opts) => {
  if (!url.endsWith("/rest/v1/rpc/rol_actual")) throw new Error("url inesperada " + url);
  if (opts.headers.Authorization === "Bearer invalido") return new Response("no", { status: 401 });
  return new Response(JSON.stringify(rolFalso), { status: 200 });
};
const env = {
  NEXT_PUBLIC_SUPABASE_URL: "https://ejemplo.supabase.co", NEXT_PUBLIC_SUPABASE_ANON_KEY: "anon-falsa",
  AI: { run: async () => { if (iaFalla) throw new Error("cuota"); return { response: iaTexto }; } },
  ASSETS: { fetch: async (req) => new Response("sitio " + new URL(req.url).pathname, { status: 200 }) },
};
async function pedir({ token = "Bearer valido", origen = ORIGEN, bytes = 1000, rol = "administrador", falla = false, ia = null, metodo = "POST", ruta = "/api/lectura" } = {}) {
  rolFalso = rol; iaFalla = falla; if (ia !== null) iaTexto = ia;
  const h = { Authorization: token };
  if (origen) h.Origin = origen;
  const req = new Request(ORIGEN + ruta, { method: metodo, headers: h, body: metodo === "POST" ? new Uint8Array(bytes) : undefined });
  return worker.fetch(req, env);
}

let r = await pedir();
assert.equal(r.status, 200); assert.equal((await r.json()).datos.nombre, "Catán");
r = await pedir({ origen: "https://otro.ejemplo" }); assert.equal(r.status, 403);
r = await pedir({ token: "Bearer invalido" }); assert.equal(r.status, 401);
r = await pedir({ token: "" }); assert.equal(r.status, 401);
r = await pedir({ rol: "mediador" }); assert.equal(r.status, 403);
r = await pedir({ bytes: 2_000_000 }); assert.equal(r.status, 413);
r = await pedir({ falla: true }); assert.equal(r.status, 503);
r = await pedir({ ia: "sin json" }); assert.equal(r.status, 422);
r = await pedir({ metodo: "GET" }); assert.equal(r.status, 405);
r = await worker.fetch(new Request(ORIGEN + "/catalogo/"), env); assert.equal(await r.text(), "sitio /catalogo/");
assert.equal(limpiarRespuesta('{"nombre":"  ","edad_min":"doce"}').datos.nombre, null);
console.log("OK: pruebas simuladas del Worker pasaron (11 casos)");
