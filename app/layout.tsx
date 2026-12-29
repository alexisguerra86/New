import type { Metadata } from "next";
import "./globals.css";
import Cabecera from "@/components/Cabecera";
import { NOMBRE_APP, MARCA } from "@/config/marca";

export const metadata: Metadata = {
  title: `${NOMBRE_APP} de ${MARCA}`,
  description: "Gestión de ludotecas escolares",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es">
      <body>
        <Cabecera />
        <main id="contenido">{children}</main>
      </body>
    </html>
  );
}
