import Link from "next/link";
import { notFound } from "next/navigation";
import FormJuego from "@/components/FormJuego";
import { guardarEdicion } from "@/acciones";
import { listarCategorias, obtenerJuego } from "@/lib/catalogo";
import { exigirUsuario, PUEDE_EDITAR_CATALOGO } from "@/lib/sesion";

export const dynamic = "force-dynamic";

export default async function EditarJuego({
  params,
  searchParams,
}: {
  params: Promise<{ codigo: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const usuario = await exigirUsuario(PUEDE_EDITAR_CATALOGO);
  const { codigo: raw } = await params;
  const { error } = await searchParams;
  const codigo = decodeURIComponent(raw);
  const juego = await obtenerJuego(usuario.id, codigo);
  if (!juego) notFound();
  const categorias = await listarCategorias(usuario.id);
  const accion = guardarEdicion.bind(null, codigo);

  return (
    <>
      <p className="migas"><Link href={`/catalogo/${encodeURIComponent(codigo)}`}>← Volver a la ficha</Link></p>
      <h1>Editar {juego.nombre}</h1>
      {error && <p className="error" role="alert">{error}</p>}
      <datalist id="categorias">{categorias.map((c) => <option key={c} value={c} />)}</datalist>
      <FormJuego
        accion={accion}
        textoBoton="Guardar cambios"
        valores={{
          nombre: juego.nombre,
          categoria: juego.categoria ?? "",
          editorial: juego.editorial ?? "",
          autores: juego.autores,
          edad_min: juego.edad_min,
          edad_max: juego.edad_max,
          jugadores_min: juego.jugadores_min,
          jugadores_max: juego.jugadores_max,
          duracion_min_minutos: juego.duracion_min_minutos,
          mecanicas: juego.mecanicas,
          habilidades: juego.habilidades,
          descripcion: juego.descripcion ?? "",
          tutorial_url: juego.tutorial_url ?? "",
          manual_url: juego.manual_url ?? "",
          observaciones_mediacion: juego.observaciones_mediacion ?? "",
          foto_url: juego.foto_url ?? "",
          codigo_barras: juego.codigo_barras ?? "",
        }}
      />
    </>
  );
}
