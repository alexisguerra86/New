// Pruebas con respuestas SIMULADAS del modelo (no se llamó a Workers AI desde aquí).
import { limpiarRespuesta } from "../lectura.js";
import assert from "node:assert/strict";
const bien = limpiarRespuesta('Claro: {"nombre":"Catán","editorial":"Devir","autores":["Klaus Teuber"],"edad_min":10,"edad_max":null,"jugadores_min":3,"jugadores_max":4,"duracion_min_minutos":90,"reglas":"inventadas"}');
assert.equal(bien.datos.nombre, "Catán");
assert.deepEqual(bien.datos.autores, ["Klaus Teuber"]);
assert.equal(bien.datos.edad_max, null);
assert.equal(bien.datos.reglas, undefined);
assert.equal(limpiarRespuesta("sin json").error, "La lectura no devolvió datos utilizables.");
const raro = limpiarRespuesta('{"nombre":"  ","edad_min":"doce","jugadores_max":-2,"autores":"no lista"}');
assert.equal(raro.datos.nombre, null);
assert.equal(raro.datos.edad_min, null);
assert.equal(raro.datos.jugadores_max, null);
assert.deepEqual(raro.datos.autores, []);
console.log("OK: 4 casos simulados pasaron");
