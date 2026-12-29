import Escaner from "@/components/Escaner";
import { devolverCopia } from "@/acciones-prestamos";
import { exigirUsuario, PUEDE_PRESTAR } from "@/lib/sesion";
import { buscarCopia, TIPOS_INCIDENCIA } from "@/lib/prestamos";

export const dynamic = "force-dynamic";

export default async function Devolver({
  searchParams,
}: {
  searchParams: Promise<{ codigo?: string; error?: string }>;
}) {
  const usuario = await exigirUsuario(PUEDE_PRESTAR);
  const { codigo: raw, error } = await searchParams;
  const codigo = (raw ?? "").trim().slice(0, 64);
  const copia = codigo ? await buscarCopia(usuario.id, codigo) : null;

  return (
    <>
      <h1>Registrar devolución</h1>
      {error && <p className="error" role="alert">{error}</p>}

      <Escaner destino="/devolver" />

      <form action="/devolver" className="formulario" style={{ marginTop: "1rem" }} role="search">
        <div>
          <label htmlFor="codigo"><strong>¿No se puede con la cámara? Escribe el código de la copia</strong></label>
          <input id="codigo" name="codigo" className="campo" autoComplete="off" defaultValue={codigo} placeholder="Código QR o de barras de la copia" />
        </div>
        <div>
          <button className="btn btn-verde" type="submit">Buscar copia</button>
        </div>
      </form>

      {codigo && !copia && (
        <p className="error" role="alert">No encontramos la copia {codigo} en la ludoteca.</p>
      )}

      {copia && !copia.prestamo_id && (
        <p className="aviso" role="status">
          {copia.juego_nombre} ({copia.codigo_qr}) no tiene un préstamo abierto. Revisa el listado de préstamos.
        </p>
      )}

      {copia && copia.prestamo_id && (
        <form action={devolverCopia} className="formulario seccion" style={{ marginTop: "1rem" }}>
          <h2 style={{ margin: 0 }}>{copia.juego_nombre}</h2>
          <p style={{ margin: 0 }}>
            Copia {copia.codigo_qr} · prestada a {copia.prestado_a ?? "sin nombre"} · vence el {copia.fecha_prevista}
          </p>
          <input type="hidden" name="codigo_copia" value={copia.codigo_qr} />

          <fieldset>
            <legend>Revisión física al recibir</legend>
            <p className="muted" style={{ margin: "0 0 0.5rem" }}>Desmarca lo que falte o esté dañado.</p>
            <label style={{ display: "block" }}><input type="checkbox" name="caja" defaultChecked /> Caja en buen estado</label>
            <label style={{ display: "block" }}><input type="checkbox" name="piezas" defaultChecked /> Piezas completas</label>
            <label style={{ display: "block" }}><input type="checkbox" name="manual" defaultChecked /> Manual o reglas presentes</label>
            <label style={{ display: "block" }}><input type="checkbox" name="sin_danos" defaultChecked /> Sin daños visibles</label>
          </fieldset>

          <div>
            <label htmlFor="observaciones">Observaciones</label>
            <textarea id="observaciones" name="observaciones" className="campo" rows={2} />
          </div>

          <fieldset>
            <legend>Incidencia (opcional)</legend>
            <div className="fila">
              <div>
                <label htmlFor="incidencia_tipo">Tipo</label>
                <select id="incidencia_tipo" name="incidencia_tipo" className="campo" defaultValue="">
                  <option value="">Sin incidencia</option>
                  {Object.entries(TIPOS_INCIDENCIA).map(([k, v]) => (
                    <option key={k} value={k}>{v}</option>
                  ))}
                </select>
              </div>
              <div>
                <label htmlFor="incidencia_nivel">Nivel formativo</label>
                <select id="incidencia_nivel" name="incidencia_nivel" className="campo" defaultValue="">
                  <option value="">—</option>
                  <option value="1">1</option>
                  <option value="2">2</option>
                  <option value="3">3</option>
                  <option value="4">4</option>
                </select>
              </div>
            </div>
            <div>
              <label htmlFor="incidencia_accion">Acción acordada</label>
              <input id="incidencia_accion" name="incidencia_accion" className="campo" />
            </div>
          </fieldset>

          <div>
            <button className="btn btn-verde" type="submit">Registrar devolución</button>
          </div>
        </form>
      )}
    </>
  );
}
