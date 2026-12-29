"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import Escaner from "@/components/Escaner";
import { buscarCopia, registrarDevolucion, TIPOS_INCIDENCIA } from "@/lib/api";
import { Protegido, PUEDE_PRESTAR } from "@/lib/sesion";

type Encontrada = Awaited<ReturnType<typeof buscarCopia>>;
const RESULTADO: Record<string, string> = { completa: "completa", con_faltantes: "con faltantes", danado: "dañada", incompleto: "incompleta" };

function Devolver() {
  const params = useSearchParams();
  const codigo = (params.get("codigo") ?? "").trim().slice(0, 64);
  const [manual, setManual] = useState(codigo);
  const [copia, setCopia] = useState<Encontrada | undefined>(undefined);
  const [error, setError] = useState("");
  const [caja, setCaja] = useState(true);
  const [piezas, setPiezas] = useState(true);
  const [manualOk, setManualOk] = useState(true);
  const [sinDanos, setSinDanos] = useState(true);
  const [obs, setObs] = useState("");
  const [tipo, setTipo] = useState("");
  const [nivel, setNivel] = useState("");
  const [accion, setAccion] = useState("");

  useEffect(() => {
    if (!codigo) { setCopia(null); return; }
    buscarCopia(codigo).then(setCopia).catch((e) => setError((e as Error).message));
  }, [codigo]);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!copia) return;
    setError("");
    const r = await registrarDevolucion({
      codigo_copia: copia.copia.codigo_qr, caja, piezas_ok: piezas, manual: manualOk, sin_danos: sinDanos,
      observaciones: obs.trim() || null, incidencia_tipo: tipo || null, incidencia_nivel: nivel ? Number(nivel) : null,
      incidencia_accion: accion.trim() || null,
    });
    if (!r.ok) { setError(r.error); return; }
    window.location.assign(`/prestamos/?ok=${encodeURIComponent(`Devolución registrada. Resultado: ${RESULTADO[r.datos] ?? r.datos}.`)}`);
  }

  return (
    <>
      <h1>Registrar devolución</h1>
      {error && <p className="error" role="alert">{error}</p>}
      <Escaner destino="/devolver/" />
      <form className="formulario" style={{ marginTop: "1rem" }} role="search" onSubmit={(e) => { e.preventDefault(); window.location.assign(`/devolver/?codigo=${encodeURIComponent(manual.trim())}`); }}>
        <div>
          <label htmlFor="codigo"><strong>¿No se puede con la cámara? Escribe el código de la copia</strong></label>
          <input id="codigo" className="campo" autoComplete="off" value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Código QR o de barras de la copia" />
        </div>
        <div><button className="btn btn-verde" type="submit">Buscar copia</button></div>
      </form>

      {codigo && copia === null && <p className="error" role="alert">No encontramos la copia {codigo} en la ludoteca.</p>}
      {copia && copia.copia.estado_efectivo !== "prestado" && (
        <p className="aviso" role="status">{copia.juego.nombre} ({copia.copia.codigo_qr}) no tiene un préstamo abierto. Revisa el listado de préstamos.</p>
      )}

      {copia && copia.copia.estado_efectivo === "prestado" && (
        <form className="formulario seccion" style={{ marginTop: "1rem" }} onSubmit={guardar}>
          <h2 style={{ margin: 0 }}>{copia.juego.nombre}</h2>
          <p style={{ margin: 0 }}>Copia {copia.copia.codigo_qr} · prestada a {copia.copia.prestado_a} · vence el {copia.copia.fecha_prevista}</p>
          <fieldset>
            <legend>Revisión física al recibir</legend>
            <p className="muted" style={{ margin: "0 0 0.5rem" }}>Desmarca lo que falte o esté dañado.</p>
            <label style={{ display: "block" }}><input type="checkbox" checked={caja} onChange={(e) => setCaja(e.target.checked)} /> Caja en buen estado</label>
            <label style={{ display: "block" }}><input type="checkbox" checked={piezas} onChange={(e) => setPiezas(e.target.checked)} /> Piezas completas</label>
            <label style={{ display: "block" }}><input type="checkbox" checked={manualOk} onChange={(e) => setManualOk(e.target.checked)} /> Manual o reglas presentes</label>
            <label style={{ display: "block" }}><input type="checkbox" checked={sinDanos} onChange={(e) => setSinDanos(e.target.checked)} /> Sin daños visibles</label>
          </fieldset>
          <div><label htmlFor="observaciones">Observaciones</label><textarea id="observaciones" className="campo" rows={2} value={obs} onChange={(e) => setObs(e.target.value)} /></div>
          <fieldset>
            <legend>Incidencia (opcional)</legend>
            <div className="fila">
              <div>
                <label htmlFor="incidencia_tipo">Tipo</label>
                <select id="incidencia_tipo" className="campo" value={tipo} onChange={(e) => setTipo(e.target.value)}>
                  <option value="">Sin incidencia</option>
                  {Object.entries(TIPOS_INCIDENCIA).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                </select>
              </div>
              <div>
                <label htmlFor="incidencia_nivel">Nivel formativo</label>
                <select id="incidencia_nivel" className="campo" value={nivel} onChange={(e) => setNivel(e.target.value)}>
                  <option value="">—</option>
                  {["1", "2", "3", "4"].map((n) => <option key={n} value={n}>{n}</option>)}
                </select>
              </div>
            </div>
            <div><label htmlFor="incidencia_accion">Acción acordada</label><input id="incidencia_accion" className="campo" value={accion} onChange={(e) => setAccion(e.target.value)} /></div>
          </fieldset>
          <div><button className="btn btn-verde" type="submit">Registrar devolución</button></div>
        </form>
      )}
    </>
  );
}

export default function Pagina() {
  return <Protegido roles={PUEDE_PRESTAR}><Suspense fallback={<p>Cargando…</p>}><Devolver /></Suspense></Protegido>;
}
