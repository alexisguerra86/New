import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Ludoteca Viva",
  description: "Gestión de ludotecas escolares",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <a href="#contenido" className="skip">Saltar al contenido</a>
        <header className="top">
          <span className="marca">Ludoteca Viva</span>
          <a href="/catalogo">Catálogo</a>
        </header>
        <main id="contenido">{children}</main>
      </body>
    </html>
  );
}
