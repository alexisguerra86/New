import type { Metadata } from "next";
import "./globals.css";
import { cerrarSesion } from "@/acciones-sesion";
import { usuarioActual, type Usuario } from "@/lib/sesion";
import { NOMBRE_APP, MARCA } from "@/config/marca";

export const metadata: Metadata = {
  title: `${NOMBRE_APP} de ${MARCA}`,
  description: "Gestión de ludotecas escolares",
};

const ROL: Record<Usuario["rol"], string> = {
  administrador: "Administración",
  mediador: "Mediador lúdico",
  docente: "Docente",
  consulta: "Consulta",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // Si Supabase aún no está configurado, la cabecera sale sin sesión en vez de romper la página.
  let usuario: Usuario | null = null;
  try {
    usuario = await usuarioActual();
  } catch {
    usuario = null;
  }

  return (
    <html lang="es">
      <body>
        <a href="#contenido" className="skip">Saltar al contenido</a>
        <header className="top">
          <a href="/catalogo" className="marca" aria-label={`${NOMBRE_APP}, inicio del catálogo`}>
            <img className="logo" src="/brand/wordmark.png" alt="Semillero Lúdico" height={64} />
            <span className="marca-texto">
              <span className="marca-grande">{NOMBRE_APP}</span>
            </span>
          </a>
          <nav aria-label="Principal">
            {usuario ? (
              <>
                <a className="pastilla" href="/catalogo">Catálogo</a>
                {["administrador", "mediador"].includes(usuario.rol) && (
                  <>
                    <a className="pastilla" href="/prestamos">Préstamos</a>
                    <a className="pastilla" href="/estudiantes">Estudiantes</a>
                    <a className="pastilla" href="/etiquetas">Etiquetas</a>
                  </>
                )}
                {usuario.rol === "administrador" && (
                  <a className="pastilla pastilla-destacada" href="/escanear">Escanear</a>
                )}
                <span className="usuario">{usuario.nombre} · {ROL[usuario.rol]}</span>
                <form action={cerrarSesion}>
                  <button className="btn btn-sec btn-chico" type="submit">Salir</button>
                </form>
              </>
            ) : (
              <a className="btn btn-chico" href="/login">Entrar</a>
            )}
          </nav>
        </header>
        <div className="linea-franja" aria-hidden="true" />
        <main id="contenido">{children}</main>
      </body>
    </html>
  );
}
