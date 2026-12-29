import Link from "next/link";
import { exigirUsuario, PUEDE_PRESTAR } from "@/lib/sesion";
import { actualizarAtrasos, listarPrestamosAbiertos, MODALIDADES } from "@/lib/prestamos";

export const dynamic = "force-dynamic";

export default async function Prestamos({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const usuario = await exigirUsuario(PUEDE_PRESTAR);
  const { ok, error } = await searchParams;
  await actualizarAtrasos(usuario.id);
  const abiertos = await listarPrestamosAbiertos(usuario.id);
  const atrasados = abiertos.filter((p) => p.estado === "atrasado").length;

  return (
    <>
      <h1>Préstamos</h1>
      {ok && <p className="exito" role="status">{ok}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="fila" style={{ margin: "0.5rem 0 1rem" }}>
        <Link className="btn" href="/prestamos/nuevo">Nuevo préstamo</Link>
        <Link className="btn btn-sec" href="/devolver">Registrar devolución</Link>
      </div>

      <p style={{ marginTop: 0 }}>
        {abiertos.length === 0
          ? "No hay juegos prestados ahora."
          : `${abiertos.length} ${abiertos.length === 1 ? "juego prestado" : "juegos prestados"}`}
        {atrasados > 0 && <strong> · {atrasados} {atrasados === 1 ? "atrasado" : "atrasados"}</strong>}
      </p>

      <ul className="lista-prestamos" aria-label="Préstamos abiertos">
        {abiertos.map((p) => (
          <li key={p.id} className={`prestamo ${p.estado === "atrasado" ? "prestamo-atrasado" : ""}`}>
            <div>
              <strong>{p.juego_nombre}</strong> <span className="muted">({p.codigo_interno} · copia {p.codigo_qr})</span>
            </div>
            <div>
              Prestado a <strong>{p.prestado_a ?? "Sin nombre"}</strong> · {p.curso} · {MODALIDADES[p.modalidad] ?? p.modalidad}
            </div>
            <div>
              Vence el {p.fecha_prevista}{" "}
              {p.estado === "atrasado" ? <span className="etiqueta-atraso">Atrasado</span> : <span className="etiqueta-activo">En plazo</span>}
              {" · "}Préstamo n.º {p.numero_correlativo}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}
