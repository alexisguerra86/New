import Link from "next/link";
import Escaner from "@/components/Escaner";
import { nuevoPrestamo } from "@/acciones-prestamos";
import { exigirUsuario, PUEDE_PRESTAR } from "@/lib/sesion";
import { buscarCopia, leerConfiguracion, listarEstudiantes, MODALIDADES } from "@/lib/prestamos";

export const dynamic = "force-dynamic";

export default async function NuevoPrestamo({
  searchParams,
}: {
  searchParams: Promise<{ codigo?: string; error?: string }>;
}) {
  const usuario = await exigirUsuario(PUEDE_PRESTAR);
  const { codigo: raw, error } = await searchParams;
  const codigo = (raw ?? "").trim().slice(0, 64);
  const [copia, estudiantes, cfg] = await Promise.all([
    codigo ? buscarCopia(usuario.id, codigo) : Promise.resolve(null),
    listarEstudiantes(usuario.id),
    leerConfiguracion(usuario.id),
  ]);
  const modalidadesActivas = cfg
    ? Object.entries(MODALIDADES).filter(([k]) =>
        k === "recreo" ? cfg.modalidad_recreo_activa
        : k === "aula" ? cfg.modalidad_aula_activa
        : cfg.modalidad_domiciliario_activa)
    : [];

  return (
    <>
      <h1>Nuevo préstamo</h1>
      {error && <p className="error" role="alert">{error}</p>}

      <Escaner destino="/prestamos/nuevo" />

      <form action="/prestamos/nuevo" className="formulario" style={{ marginTop: "1rem" }} role="search">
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

      {copia && copia.prestamo_id && (
        <section className="formulario seccion" aria-labelledby="prestada">
          <h2 id="prestada" style={{ margin: 0 }}>Esta copia ya está prestada</h2>
          <p style={{ margin: 0 }}>
            {copia.juego_nombre} ({copia.codigo_interno}), a {copia.prestado_a ?? "sin nombre"}. Vence el {copia.fecha_prevista}.
          </p>
          <div>
            <Link className="btn" href={`/devolver?codigo=${encodeURIComponent(copia.codigo_qr)}`}>Registrar su devolución</Link>
          </div>
        </section>
      )}

      {copia && !copia.prestamo_id && (
        <form action={nuevoPrestamo} className="formulario seccion" style={{ marginTop: "1rem" }}>
          <h2 style={{ margin: 0 }}>{copia.juego_nombre}</h2>
          <p style={{ margin: 0 }}>Copia {copia.codigo_qr} · {copia.codigo_interno} · {copia.estado_efectivo}</p>
          <input type="hidden" name="codigo_copia" value={copia.codigo_qr} />

          {copia.estado_efectivo !== "disponible" && (
            <p className="error" role="alert">
              Esta copia está en estado &quot;{copia.estado_efectivo}&quot;. Revisa antes de prestarla.
            </p>
          )}

          <fieldset>
            <legend>Modalidad</legend>
            {modalidadesActivas.length === 0 && <p>No hay modalidades activas. Revisa la configuración.</p>}
            {modalidadesActivas.map(([k, v], i) => (
              <label key={k} style={{ display: "block", margin: "0.25rem 0" }}>
                <input type="radio" name="modalidad" value={k} defaultChecked={i === 0} /> {v}
              </label>
            ))}
            {cfg && (
              <p className="muted" style={{ margin: 0 }}>
                Plazo: {cfg.duracion_dias_default} días (domiciliario: hasta {cfg.duracion_domiciliario_max_dias}).
              </p>
            )}
          </fieldset>

          <fieldset>
            <legend>¿Quién lo lleva?</legend>
            <div>
              <label htmlFor="estudiante_id">Estudiante (individual)</label>
              <select id="estudiante_id" name="estudiante_id" className="campo" defaultValue="">
                <option value="">— Préstamo a un grupo —</option>
                {estudiantes.map((e) => (
                  <option key={e.id} value={e.id}>{e.nombre} · {e.curso}</option>
                ))}
              </select>
            </div>
            <div className="fila">
              <div>
                <label htmlFor="grupo_nombre">Grupo (si no es un estudiante)</label>
                <input id="grupo_nombre" name="grupo_nombre" className="campo" placeholder="Ej.: Grupo 2" />
              </div>
              <div>
                <label htmlFor="curso_grupo">Curso del grupo</label>
                <input id="curso_grupo" name="curso_grupo" className="campo" placeholder="Ej.: 5.º básico A" />
              </div>
            </div>
          </fieldset>

          <div>
            <button className="btn btn-verde" type="submit" disabled={copia.estado_efectivo !== "disponible"}>Registrar préstamo</button>
          </div>
        </form>
      )}
    </>
  );
}
