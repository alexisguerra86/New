// Búsqueda de datos de un juego en fuentes públicas. Solo devuelve lo que la fuente dice;
// nada se inventa. Cada resultado trae su fuente y su enlace.
const UA = "ALoJugar/1.0 (ludoteca escolar; uso administrativo)"; // identificación genérica, sin datos personales

// Wikidata (CC0, sin clave). Propiedades verificadas: P1872 jugadores mínimo, P1873 máximo,
// P2047 duración (unidad minutos u horas), P2899 edad mínima, P2339 BoardGameGeek, P287 diseñador,
// P123 editorial, P577 fecha de publicación.
const WD = "https://www.wikidata.org/w/api.php";
const esperar = (ms) => new Promise((ok) => setTimeout(ok, ms));
const cantidad = (c) => { const n = Number(String(c?.amount ?? "").replace("+", "")); return Number.isInteger(n) && n > 0 ? n : null; };
const reclamo = (claims, p) => (claims?.[p] ?? []).map((s) => s.mainsnak?.datavalue?.value).filter((v) => v != null);

// Caché corta en memoria del Worker: evita repetir la misma búsqueda.
const cache = new Map();
const TTL_MS = 10 * 60 * 1000;

// Error de límite de Wikidata: se avisa a la persona y no se reintenta de inmediato.
export class LimiteWikidata extends Error {
  constructor(espera) { super("Wikidata está ocupado. Intenta en unos minutos."); this.codigo = "WD-429"; this.espera = espera; }
}

export async function buscarWikidata(nombre) {
  const clave = nombre.trim().toLowerCase();
  const previa = cache.get(clave);
  if (previa && Date.now() - previa.t < TTL_MS) return previa.v;
  const v = await buscarWikidataReal(nombre);
  cache.set(clave, { t: Date.now(), v });
  return v;
}

async function buscarWikidataReal(nombre) {
  const u = new URL(WD);
  u.search = new URLSearchParams({ action: "wbsearchentities", search: nombre, language: "es", uselang: "es", type: "item", limit: "3", format: "json", origin: "*" }).toString();
  const r = await fetch(u, { headers: { "User-Agent": UA } });
  if (r.status === 429) throw new LimiteWikidata(r.headers.get("Retry-After"));
  if (!r.ok) return [];
  const hallados = ((await r.json()).search ?? []).slice(0, 3);
  if (!hallados.length) return [];
  await esperar(1000);
  const ids = hallados.map((e) => e.id).join("|");
  const e = await fetch(`${WD}?action=wbgetentities&ids=${ids}&props=labels|claims&languages=es|en&format=json&origin=*`, { headers: { "User-Agent": UA } });
  if (e.status === 429) throw new LimiteWikidata(e.headers.get("Retry-After"));
  if (!e.ok) return hallados.map((h) => ({ fuente: "Wikidata", url: `https://www.wikidata.org/wiki/${h.id}`, nombre: h.label ?? null, descripcion_fuente: h.description ?? null }));
  const entidades = (await e.json()).entities ?? {};
  // Etiquetas de diseñadores y editoriales (una sola petición extra).
  const refs = new Set();
  for (const id of Object.keys(entidades)) {
    for (const p of ["P287", "P123"]) for (const v of reclamo(entidades[id].claims, p)) if (v?.id) refs.add(v.id);
  }
  let etiquetas = {};
  if (refs.size) {
    await esperar(1000);
    const l = await fetch(`${WD}?action=wbgetentities&ids=${[...refs].slice(0, 40).join("|")}&props=labels&languages=es|en&format=json&origin=*`, { headers: { "User-Agent": UA } });
    if (l.status === 429) throw new LimiteWikidata(l.headers.get("Retry-After"));
    if (l.ok) {
      const ents = (await l.json()).entities ?? {};
      etiquetas = Object.fromEntries(Object.entries(ents).map(([k, v]) => [k, v.labels?.es?.value ?? v.labels?.en?.value ?? null]));
    }
  }
  return hallados.map((h) => {
    const c = entidades[h.id]?.claims ?? {};
    const minutos = (() => {
      const s = (c.P2047 ?? [])[0]?.mainsnak?.datavalue?.value;
      if (!s) return null;
      const n = cantidad(s);
      const horas = (c.P2047 ?? [])[0]?.mainsnak?.datavalue?.value?.unit?.endsWith?.("25235");
      return n == null ? null : horas ? n * 60 : n;
    })();
    const anio = (() => { const t = reclamo(c, "P577")[0]?.time; const m = t && t.match(/^[+-](\d{4})/); return m ? Number(m[1]) : null; })();
    const bgg = reclamo(c, "P2339")[0];
    return {
      fuente: "Wikidata",
      url: `https://www.wikidata.org/wiki/${h.id}`,
      nombre: entidades[h.id]?.labels?.es?.value ?? h.label ?? null,
      descripcion_fuente: h.description ?? null,
      anio,
      jugadores_min: cantidad(reclamo(c, "P1872")[0]),
      jugadores_max: cantidad(reclamo(c, "P1873")[0]),
      duracion_min_minutos: minutos,
      edad_min: cantidad(reclamo(c, "P2899")[0]),
      autores: reclamo(c, "P287").map((v) => etiquetas[v.id]).filter(Boolean),
      editorial: reclamo(c, "P123").map((v) => etiquetas[v.id]).filter(Boolean)[0] ?? null,
      bgg_url: bgg ? `https://boardgamegeek.com/boardgame/${bgg}` : null,
    };
  });
}

const entidad = (t) => t.replace(/&quot;/g, '"').replace(/&#10;/g, " ").replace(/&amp;/g, "&").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&#(\d+);/g, (_, n) => String.fromCharCode(Number(n)));
const etiquetas = (xml, tipo) => [...xml.matchAll(new RegExp(`<link type="${tipo}"[^>]*value="([^"]+)"`, "g"))].map((m) => entidad(m[1]));
const valor = (xml, etiqueta) => { const m = xml.match(new RegExp(`<${etiqueta} value="([^"]*)"`)); return m ? entidad(m[1]) : null; };
const entero = (x) => (x && /^\d+$/.test(x) && Number(x) > 0 ? Number(x) : null);

// Interpreta un <item> de BoardGameGeek (XML API2). Requiere token de aplicación.
export function leerItemBgg(xml) {
  const nombre = (xml.match(/<name type="primary"[^>]*value="([^"]+)"/) || [])[1];
  const id = (xml.match(/<item type="boardgame" id="(\d+)"/) || [])[1];
  return {
    fuente: "BoardGameGeek",
    url: id ? `https://boardgamegeek.com/boardgame/${id}` : null,
    nombre: nombre ? entidad(nombre) : null,
    anio: entero(valor(xml, "yearpublished")),
    jugadores_min: entero(valor(xml, "minplayers")),
    jugadores_max: entero(valor(xml, "maxplayers")),
    duracion_min_minutos: entero(valor(xml, "playingtime")),
    edad_min: entero(valor(xml, "minage")),
    autores: etiquetas(xml, "boardgamedesigner"),
    editorial: etiquetas(xml, "boardgamepublisher")[0] ?? null,
    categorias: etiquetas(xml, "boardgamecategory"),
    mecanicas: etiquetas(xml, "boardgamemechanic"),
  };
}

export async function buscarBgg(nombre, token) {
  if (!token) return [];
  const cab = { "User-Agent": UA, Authorization: `Bearer ${token}` };
  const b = await fetch(`https://boardgamegeek.com/xmlapi2/search?type=boardgame&query=${encodeURIComponent(nombre)}`, { headers: cab });
  if (!b.ok) return [];
  const ids = [...(await b.text()).matchAll(/<item type="boardgame" id="(\d+)"/g)].map((m) => m[1]).slice(0, 3);
  if (!ids.length) return [];
  await new Promise((ok) => setTimeout(ok, 5000)); // BGG pide ~5 s entre peticiones
  const t = await fetch(`https://boardgamegeek.com/xmlapi2/thing?id=${ids.join(",")}`, { headers: cab });
  if (!t.ok) return [];
  const xml = await t.text();
  return [...xml.matchAll(/<item type="boardgame"[\s\S]*?<\/item>/g)].map((m) => leerItemBgg(m[0]));
}
