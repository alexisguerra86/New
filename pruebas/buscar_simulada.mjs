// Pruebas SIMULADAS del lector de BoardGameGeek: el XML es de ejemplo, no de la web real.
import assert from "node:assert/strict";
import { leerItemBgg } from "../buscar.js";
const xml = `<item type="boardgame" id="12345"><name type="primary" sortindex="1" value="Cheating Moth"/>
<yearpublished value="2019"/><minplayers value="2"/><maxplayers value="6"/><playingtime value="30"/><minage value="8"/>
<link type="boardgamedesigner" id="1" value="Emely Brand"/><link type="boardgamedesigner" id="2" value="Lukas Brand"/>
<link type="boardgamepublisher" id="3" value="Drei Magier &amp; Devir"/><link type="boardgamecategory" id="4" value="Card Game"/></item>`;
const j = leerItemBgg(xml);
assert.equal(j.nombre, "Cheating Moth");
assert.equal(j.url, "https://boardgamegeek.com/boardgame/12345");
assert.deepEqual(j.autores, ["Emely Brand", "Lukas Brand"]);
assert.equal(j.editorial, "Drei Magier & Devir");
assert.equal(j.jugadores_max, 6);
assert.equal(j.duracion_min_minutos, 30);
assert.equal(leerItemBgg("<item></item>").anio, null);
console.log("OK: lector BGG simulado (2 casos) pasó");
