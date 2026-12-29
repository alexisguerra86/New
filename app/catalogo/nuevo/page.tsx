import Link from "next/link";
import FormJuego from "@/components/FormJuego";
import { guardarNuevo } from "@/acciones";
import { listarCategorias } from "@/lib/catalogo";
import { exigirUsuario, PUEDE_EDITAR_CATALOGO } from "@/lib/sesion";

export const dynamic = "force-dynamic";

export default async function NuevoJuego({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; codigo_barras?: string }>;
}) {
  const usuario = await exigirUsuario(PUEDE_EDITAR_CATALOGO);
  const { error, codigo_barras } = await searchParams;
  const categorias = await listarCategorias(usuario.id);
  return (
    <>
      <p className="migas"><Link href="/catalogo">← Volver al catálogo</Link></p>
      <h1>Agregar juego</h1>
      <p style={{ marginTop: 0 }}>Completa lo que tengas. Después podrás agregar los ejemplares.</p>
      {error && <p className="error" role="alert">{error}</p>}
      <datalist id="categorias">{categorias.map((c) => <option key={c} value={c} />)}</datalist>
      <FormJuego accion={guardarNuevo} textoBoton="Crear juego" valores={{ codigo_barras: codigo_barras ?? "" }} />
    </>
  );
}
