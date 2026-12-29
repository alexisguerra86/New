import Link from "next/link";
import FormJuego from "@/components/FormJuego";
import { guardarNuevo } from "@/acciones";
import { listarCategorias } from "@/lib/catalogo";

export const dynamic = "force-dynamic";

export default async function NuevoJuego({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  const categorias = await listarCategorias();
  return (
    <>
      <p><Link href="/catalogo">← Volver al catálogo</Link></p>
      <h1>Agregar juego</h1>
      {error && <p className="error" role="alert">{error}</p>}
      <datalist id="categorias">{categorias.map((c) => <option key={c} value={c} />)}</datalist>
      <FormJuego accion={guardarNuevo} textoBoton="Crear juego" />
    </>
  );
}
