import { nuevoEstudiante } from "@/acciones-prestamos";
import { exigirUsuario, PUEDE_PRESTAR } from "@/lib/sesion";
import { listarEstudiantes } from "@/lib/prestamos";

export const dynamic = "force-dynamic";

export default async function Estudiantes({
  searchParams,
}: {
  searchParams: Promise<{ ok?: string; error?: string }>;
}) {
  const usuario = await exigirUsuario(PUEDE_PRESTAR);
  const { ok, error } = await searchParams;
  const estudiantes = await listarEstudiantes(usuario.id);

  return (
    <>
      <h1>Estudiantes</h1>
      <p style={{ marginTop: 0 }}>
        Solo guardamos el nombre, el curso y un identificador interno del colegio. No se registra el RUN.
      </p>
      {ok && <p className="exito" role="status">{ok}</p>}
      {error && <p className="error" role="alert">{error}</p>}

      <form action={nuevoEstudiante} className="formulario">
        <h2 style={{ margin: 0 }}>Agregar estudiante</h2>
        <div className="fila">
          <div>
            <label htmlFor="identificador">Identificador interno del colegio</label>
            <input id="identificador" name="identificador" className="campo" required />
          </div>
          <div>
            <label htmlFor="nombre">Nombre</label>
            <input id="nombre" name="nombre" className="campo" required />
          </div>
          <div>
            <label htmlFor="curso">Curso</label>
            <input id="curso" name="curso" className="campo" placeholder="Ej.: 5.º básico A" required />
          </div>
        </div>
        <div>
          <button className="btn" type="submit">Guardar estudiante</button>
        </div>
      </form>

      <h2>Registrados ({estudiantes.length})</h2>
      <ul className="lista-prestamos">
        {estudiantes.map((e) => (
          <li key={e.id} className="prestamo">
            <strong>{e.nombre}</strong> · {e.curso} <span className="muted">({e.identificador_interno})</span>
          </li>
        ))}
      </ul>
    </>
  );
}
