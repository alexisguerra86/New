"use client";

import { useEffect, useState, type FormEvent } from "react";
import { crearEstudiante, listarEstudiantes, type Estudiante } from "@/lib/api";
import { Protegido, PUEDE_PRESTAR } from "@/lib/sesion";

function Estudiantes() {
  const [lista, setLista] = useState<Estudiante[]>([]);
  const [aviso, setAviso] = useState<{ tipo: "ok" | "error"; texto: string } | null>(null);
  const [identificador, setIdentificador] = useState("");
  const [nombre, setNombre] = useState("");
  const [curso, setCurso] = useState("");

  async function cargar() {
    try { setLista(await listarEstudiantes()); } catch (e) { setAviso({ tipo: "error", texto: (e as Error).message }); }
  }
  useEffect(() => { cargar(); }, []);

  async function guardar(e: FormEvent) {
    e.preventDefault();
    const r = await crearEstudiante({ identificador: identificador.trim(), nombre: nombre.trim(), curso: curso.trim() });
    if (!r.ok) { setAviso({ tipo: "error", texto: r.error }); return; }
    setAviso({ tipo: "ok", texto: "Estudiante registrado." });
    setIdentificador(""); setNombre(""); setCurso("");
    cargar();
  }

  return (
    <>
      <h1>Estudiantes</h1>
      <p style={{ marginTop: 0 }}>Solo guardamos el nombre, el curso y un identificador interno del colegio. No se registra el RUN.</p>
      {aviso && <p className={aviso.tipo === "ok" ? "exito" : "error"} role={aviso.tipo === "ok" ? "status" : "alert"}>{aviso.texto}</p>}
      <form className="formulario" onSubmit={guardar}>
        <h2 style={{ margin: 0 }}>Agregar estudiante</h2>
        <div className="fila">
          <div><label htmlFor="identificador">Identificador interno del colegio</label><input id="identificador" className="campo" value={identificador} onChange={(e) => setIdentificador(e.target.value)} required /></div>
          <div><label htmlFor="nombre">Nombre</label><input id="nombre" className="campo" value={nombre} onChange={(e) => setNombre(e.target.value)} required /></div>
          <div><label htmlFor="curso">Curso</label><input id="curso" className="campo" placeholder="Ej.: 5.º básico A" value={curso} onChange={(e) => setCurso(e.target.value)} required /></div>
        </div>
        <div><button className="btn" type="submit">Guardar estudiante</button></div>
      </form>
      <h2>Registrados ({lista.length})</h2>
      <ul className="lista-prestamos">
        {lista.map((e) => (
          <li key={e.id} className="prestamo"><strong>{e.nombre}</strong> · {e.curso} <span className="muted">({e.identificador_interno})</span></li>
        ))}
      </ul>
    </>
  );
}

export default function Pagina() {
  return <Protegido roles={PUEDE_PRESTAR}><Estudiantes /></Protegido>;
}
