
type Props = {
  onGuardar: (valores: Record<string, string>) => void;
  valores?: Partial<{
    nombre: string; categoria: string; editorial: string; autores: string[];
    edad_min: number | null; edad_max: number | null; jugadores_min: number | null; jugadores_max: number | null;
    duracion_min_minutos: number | null; mecanicas: string[]; habilidades: string[]; descripcion: string;
    tutorial_url: string; manual_url: string; observaciones_mediacion: string; foto_url: string; codigo_barras: string;
  }>;
  textoBoton: string;
};

const num = (n: number | null | undefined) => (n == null ? "" : String(n));
const lista = (a: string[] | undefined) => (a ?? []).join(", ");

// Formulario compartido para crear y editar juegos. Cada campo tiene etiqueta visible.
export default function FormJuego({ onGuardar, valores = {}, textoBoton }: Props) {
  return (
    <form className="formulario" onSubmit={(e) => { e.preventDefault(); onGuardar(Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>); }}>
      <div>
        <label htmlFor="nombre"><strong>Nombre del juego (obligatorio)</strong></label>
        <input id="nombre" name="nombre" required defaultValue={valores.nombre ?? ""} className="campo" />
      </div>
      <div className="fila">
        <div>
          <label htmlFor="categoria"><strong>Categoría</strong></label>
          <input id="categoria" name="categoria" list="categorias" defaultValue={valores.categoria ?? ""} className="campo" placeholder="Ejemplo: cooperativos" />
        </div>
        <div>
          <label htmlFor="editorial"><strong>Editorial</strong></label>
          <input id="editorial" name="editorial" defaultValue={valores.editorial ?? ""} className="campo" />
        </div>
      </div>
      <div>
        <label htmlFor="autores"><strong>Autores (separados por coma)</strong></label>
        <input id="autores" name="autores" defaultValue={lista(valores.autores)} className="campo" />
      </div>
      <fieldset style={{ border: 0, padding: 0, margin: 0, display: "grid", gap: ".6rem" }}>
        <legend><strong>Rango de edad y jugadores</strong></legend>
        <div className="fila">
          <div>
            <label htmlFor="edad_min">Edad mínima (años)</label>
            <input id="edad_min" name="edad_min" inputMode="numeric" defaultValue={num(valores.edad_min)} className="campo" />
          </div>
          <div>
            <label htmlFor="edad_max">Edad máxima (años)</label>
            <input id="edad_max" name="edad_max" inputMode="numeric" defaultValue={num(valores.edad_max)} className="campo" />
          </div>
          <div>
            <label htmlFor="jugadores_min">Jugadores mínimo</label>
            <input id="jugadores_min" name="jugadores_min" inputMode="numeric" defaultValue={num(valores.jugadores_min)} className="campo" />
          </div>
          <div>
            <label htmlFor="jugadores_max">Jugadores máximo</label>
            <input id="jugadores_max" name="jugadores_max" inputMode="numeric" defaultValue={num(valores.jugadores_max)} className="campo" />
          </div>
        </div>
      </fieldset>
      <div>
        <label htmlFor="duracion_min_minutos">Duración aproximada (minutos)</label>
        <input id="duracion_min_minutos" name="duracion_min_minutos" inputMode="numeric" defaultValue={num(valores.duracion_min_minutos)} className="campo" />
      </div>
      <div>
        <label htmlFor="mecanicas"><strong>Mecánicas (separadas por coma)</strong></label>
        <input id="mecanicas" name="mecanicas" defaultValue={lista(valores.mecanicas)} className="campo" />
      </div>
      <div>
        <label htmlFor="habilidades"><strong>Habilidades que desarrolla (separadas por coma)</strong></label>
        <input id="habilidades" name="habilidades" defaultValue={lista(valores.habilidades)} className="campo" />
      </div>
      <div>
        <label htmlFor="descripcion"><strong>Descripción</strong></label>
        <textarea id="descripcion" name="descripcion" rows={3} defaultValue={valores.descripcion ?? ""} className="campo" />
      </div>
      <div className="fila">
        <div>
          <label htmlFor="tutorial_url">Enlace al tutorial (https://)</label>
          <input id="tutorial_url" name="tutorial_url" type="url" defaultValue={valores.tutorial_url ?? ""} className="campo" />
        </div>
        <div>
          <label htmlFor="manual_url">Enlace al manual (https://)</label>
          <input id="manual_url" name="manual_url" type="url" defaultValue={valores.manual_url ?? ""} className="campo" />
        </div>
      </div>
      <div>
        <label htmlFor="codigo_barras"><strong>Código de barras de la caja (opcional)</strong></label>
        <input id="codigo_barras" name="codigo_barras" inputMode="numeric" defaultValue={valores.codigo_barras ?? ""} className="campo" placeholder="8 a 14 números" />
      </div>
      <div>
        <label htmlFor="foto_url">Enlace a la foto de la caja (https://, opcional)</label>
        <input id="foto_url" name="foto_url" type="url" defaultValue={valores.foto_url ?? ""} className="campo" />
      </div>
      <div>
        <label htmlFor="observaciones_mediacion"><strong>Observaciones de mediación</strong></label>
        <textarea id="observaciones_mediacion" name="observaciones_mediacion" rows={2} defaultValue={valores.observaciones_mediacion ?? ""} className="campo" />
      </div>
      <div>
        <button className="btn" type="submit">{textoBoton}</button>
      </div>
    </form>
  );
}
