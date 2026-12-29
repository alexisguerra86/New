"use client";

import { supabase } from "@/lib/api";
import { ROL, useUsuario } from "@/lib/sesion";
import { NOMBRE_APP } from "@/config/marca";

// Cabecera con marca, menú según el rol y salida. Todo se decide en el navegador.
export default function Cabecera() {
  const { cargando, usuario } = useUsuario();

  async function salir() {
    await supabase.auth.signOut();
    window.location.assign("/login/");
  }

  return (
    <>
      <a href="#contenido" className="skip">Saltar al contenido</a>
      <header className="top">
        <a href="/catalogo/" className="marca" aria-label={`${NOMBRE_APP}, inicio del catálogo`}>
          <img className="logo" src="/brand/wordmark.png" alt="Semillero Lúdico" height={64} />
          <span className="marca-texto">
            <span className="marca-grande">{NOMBRE_APP}</span>
          </span>
        </a>
        <nav aria-label="Principal">
          {cargando ? null : usuario ? (
            <>
              <a className="pastilla" href="/catalogo/">Catálogo</a>
              {["administrador", "mediador"].includes(usuario.rol) && (
                <>
                  <a className="pastilla" href="/prestamos/">Préstamos</a>
                  <a className="pastilla" href="/estudiantes/">Estudiantes</a>
                  <a className="pastilla" href="/etiquetas/">Etiquetas</a>
                </>
              )}
              {usuario.rol === "administrador" && (
                <a className="pastilla pastilla-destacada" href="/escanear/">Escanear</a>
              )}
              <span className="usuario">{usuario.nombre} · {ROL[usuario.rol]}</span>
              <button className="btn btn-sec btn-chico" type="button" onClick={salir}>Salir</button>
            </>
          ) : (
            <a className="btn btn-chico" href="/login/">Entrar</a>
          )}
        </nav>
      </header>
      <div className="linea-franja" aria-hidden="true" />
    </>
  );
}
