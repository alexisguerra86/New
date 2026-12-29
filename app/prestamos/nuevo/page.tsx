"use client";

import { Suspense, useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "next/navigation";
import Escaner from "@/components/Escaner";
import { buscarCopia, leerConfiguracion, listarEstudiantes, MODALIDADES, registrarPrestamo, type Configuracion, type Estudiante } from "@/lib/api";
import { Protegido, PUEDE_PRESTAR } from "@/lib/sesion";

type Encontrada = Awaited<ReturnType<typeof buscarCopia>>;

function NuevoPrestamo() {
  const params = useSearchParams();
  const codigo = (params.get("codigo") ?? "").trim().slice(0, 64);
  const [manual, setManual] = useState(codigo);
  const [copia, setCopia] = useState<Encontrada | undefined>(undefined);
  const [estudiantes, setEstudiantes] = useState<Estudiante[]>([]);
  const [cfg, setCfg] = useState<Configuracion | null>(null);
  const [error, setError] = useState("");
  const [modalidad, setModalidad] = useState("");
  const [estudiante, setEstudiante] = useState("");
  const [grupo, setGrupo] = useState("");
  const [cursoGrupo, setCursoGrupo] = useState("");

  useEffect(() => {
    (async () => {
      try {
        const [e, c] = await Promise.all([listarEstudiantes(), leerConfiguracion()]);
        setEstudiantes(e); setCfg(c);
        const activas = c ? ["recreo", "aula", "domiciliario"].filter((k) =>
          k === "recreo" ? c.modalidad_recreo_activa : k === "aula" ? c.modalidad_aula_activa : c.modalidad_domiciliario_activa) : [];
        setModalidad(activas[0] ?? "");
      } catch (err) { setError((err as Error).message); }
    })();
  }, []);

  useEffect(() => {
    if (!codigo) { setCopia(null); return; }
    buscarCopia(codigo).then(setCopia).catch((err) => setError((err as Error).message));
  }, [codigo]);

  const activas = cfg
    ? ["recreo", "aula", "domiciliario"].filter((k) => (k === "recreo" ? cfg.modalidad_recreo_activa : k === "aula" ? cfg.modalidad_aula_activa : cfg.modalidad_domiciliario_activa))
    : [];

  async function guardar(e: FormEvent) {
    e.preventDefault();
    if (!copia) return;
    setError("");
    const r = await registrarPrestamo({
      codigo_copia: copia.copia.codigo_qr, modalidad, estudiante: estudiante || null,
      grupo: estudiante ? null : grupo.trim() || null, curso_grupo: estudiante ? null : cursoGrupo.trim() || null,
    });
    if (!r.ok) { setError(r.error); return; }
    window.location.assign(`/prestamos/?ok=${encodeURIComponent(`Préstamo n.º ${r.datos} registrado.`)}`);
  }

  return (
    <>
      <h1>Nuevo préstamo</h1>
      {error && <p className="error" role="alert">{error}</p>}
      <Escaner destino="/prestamos/nuevo/" />
      <form className="formulario" style={{ marginTop: "1rem" }} role="search" onSubmit={(e) => { e.preventDefault(); window.location.assign(`/prestamos/nuevo/?codigo=${encodeURIComponent(manual.trim())}`); }}>
        <div>
          <label htmlFor="codigo"><strong>¿No se puede con la cámara? Escribe el código de la copia</strong></label>
          <input id="codigo" className="campo" autoComplete="off" value={manual} onChange={(e) => setManual(e.target.value)} placeholder="Código QR o de barras de la copia" />
        </div>
        <div><button className="btn btn-verde" type="submit">Buscar copia</button></div>
      </form>

      {codigo && copia === null && <p className="error" role="alert">No encontramos la copia {codigo} en la ludoteca.</p>}

      {copia && copia.copia.estado_efectivo === "prestado" && (
        <section className="formulario seccion">
          <h2 style={{ margin: 0 }}>Esta copia ya está prestada</h2>
          <p style={{ margin: 0 }}>{copia.juego.nombre} ({copia.juego.codigo_interno}). Vence el {copia.copia.fecha_prevista}.</p>
          <div><a className="btn" href={`/devolver/?codigo=${encodeURIComponent(copia.copia.codigo_qr)}`}>Registrar su devolución</a></div>
        </section>
      )}

      {copia && copia.copia.estado_efectivo !== "prestado" && (
        <form className="formulario seccion" style={{ marginTop: "1rem" }} onSubmit={guardar}>
          <h2 style={{ margin: 0 }}>{copia.juego.nombre}</h2>
          <p style={{ margin: 0 }}>Copia {copia.copia.codigo_qr} · {copia.juego.codigo_interno} · {copia.copia.estado_efectivo}</p>
          {copia.copia.estado_efectivo !== "disponible" && (
            <p className="error" role="alert">Esta copia está en estado &quot;{copia.copia.estado_efectivo}&quot;. Revisa antes de prestarla.</p>
          )}
          <fieldset>
            <legend>Modalidad</legend>
            {activas.length === 0 && <p>No hay modalidades activas. Revisa la configuración.</p>}
            {activas.map((k) => (
              <label key={k} style={{ display: "block", margin: "0.25rem 0" }}>
                <input type="radio" name="modalidad" value={k} checked={modalidad === k} onChange={() => setModalidad(k)} /> {MODALIDADES[k]}
              </label>
            ))}
            {cfg && <p className="muted" style={{ margin: 0 }}>Plazo: {cfg.duracion_dias_default} días (domiciliario: hasta {cfg.duracion_domiciliario_max_dias}).</p>}
          </fieldset>
          <fieldset>
            <legend>¿Quién lo lleva?</legend>
            <div>
              <label htmlFor="estudiante_id">Estudiante (individual)</label>
              <select id="estudiante_id" className="campo" value={estudiante} onChange={(e) => setEstudiante(e.target.value)}>
                <option value="">— Préstamo a un grupo —</option>
                {estudiantes.map((s) => <option key={s.id} value={s.id}>{s.nombre} · {s.curso}</option>)}
              </select>
            </div>
            {!estudiante && (
              <div className="fila">
                <div><label htmlFor="grupo_nombre">Grupo</label><input id="grupo_nombre" className="campo" value={grupo} onChange={(e) => setGrupo(e.target.value)} placeholder="Ej.: Grupo 2" /></div>
                <div><label htmlFor="curso_grupo">Curso del grupo</label><input id="curso_grupo" className="campo" value={cursoGrupo} onChange={(e) => setCursoGrupo(e.target.value)} placeholder="Ej.: 5.º básico A" /></div>
              </div>
            )}
          </fieldset>
          <div><button className="btn btn-verde" type="submit" disabled={copia.copia.estado_efectivo !== "disponible" || !modalidad}>Registrar préstamo</button></div>
        </form>
      )}
    </>
  );
}

export default function Pagina() {
  return <Protegido roles={PUEDE_PRESTAR}><Suspense fallback={<p>Cargando…</p>}><NuevoPrestamo /></Suspense></Protegido>;
}
