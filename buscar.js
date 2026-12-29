// Búsqueda de datos de un juego en fuentes públicas. Solo devuelve lo que la fuente dice;
// nada se inventa. Cada resultado trae su fuente y su enlace.
const UA = "ALoJugar/1.0 (ludoteca escolar; uso administrativo)";

// Wikidata (CC0): nombre, descripción corta y año. No requiere clave.
export async function buscarWikidata(nombre) {
  const u = new URL("https://www.wikidata.org/w/api.php");
  u.search = new URLSearchParams({ action: "wbsearchentities", search: nombre, language: "es", uselang: "es", type: "item", limit: "5", format: "json", origin: "*" }).toString();
  const r = await fetch(u, { headers: { "User-Agent": UA } });
  if (!r.ok) return [];
  const datos = await r.json();
  return (datos.search ?? []).map((e) => ({
    fuente: "Wikidata",
    url: `https://www.wikidata.org/wiki/${e.id}`,
    nombre: e.label ?? null,
    descripcion_fuente: e.description ?? null,
  }));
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
