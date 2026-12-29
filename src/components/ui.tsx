// Foto de la caja. Si no hay foto, una ilustración simple con el dado mascota.
export function FotoCaja({ url, nombre, grande }: { url: string | null; nombre: string; grande?: boolean }) {
  if (url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img className={grande ? "foto-caja grande" : "foto-caja"} src={url} alt={`Caja de ${nombre}`} loading="lazy" />;
  }
  return (
    <div className={grande ? "foto-caja grande sin-foto" : "foto-caja sin-foto"} role="img" aria-label={`Sin foto de la caja de ${nombre}`}>
      <img src="/brand/dado.png" alt="" />
      <span>Foto de la caja pendiente</span>
    </div>
  );
}

// Piezas visuales compartidas. Cada estado tiene punto de color, texto y forma: no depende solo del color.

export function claseCategoria(categoria: string | null): string {
  const c = (categoria ?? "").toLowerCase();
  if (!c) return "cat-ninguna";
  if (c.includes("coop")) return "cat-coop";
  if (c.includes("estrat")) return "cat-estr";
  if (c.includes("memor")) return "cat-memo";
  return "cat-otro";
}

export const ETIQUETA_ESTADO: Record<string, { texto: string; punto: string }> = {
  disponible: { texto: "Disponible", punto: "disponible" },
  prestado: { texto: "Prestado", punto: "prestado" },
  revision: { texto: "En revisión", punto: "revision" },
  mantencion: { texto: "En mantención", punto: "revision" },
  extraviado: { texto: "Extraviado", punto: "baja" },
  dado_baja: { texto: "Dado de baja", punto: "baja" },
};

// Puntos: un círculo por ejemplar activo, con el color de su estado.
export function Puntos({ estados }: { estados: string[] }) {
  if (estados.length === 0) return <span>Sin ejemplares</span>;
  return (
    <span className="puntos" aria-label={`${estados.length} ejemplares`}>
      {estados.map((e, i) => (
        <span key={i} className={`punto ${ETIQUETA_ESTADO[e]?.punto ?? "libre"}`} title={ETIQUETA_ESTADO[e]?.texto ?? e} />
      ))}
    </span>
  );
}

export function Icono({ tipo }: { tipo: "persona" | "reloj" | "grupo" }) {
  const trazo = { fill: "none", stroke: "currentColor", strokeWidth: 2.2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  if (tipo === "reloj")
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="12" cy="12" r="9" {...trazo} />
        <path d="M12 7v5l3 2" {...trazo} />
      </svg>
    );
  if (tipo === "grupo")
    return (
      <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
        <circle cx="9" cy="8" r="3.2" {...trazo} />
        <circle cx="17" cy="9" r="2.6" {...trazo} />
        <path d="M3.5 19c.6-3.2 2.8-5 5.5-5s4.9 1.8 5.5 5M14.5 14.4c2.6-.3 4.4 1.2 5 4.2" {...trazo} />
      </svg>
    );
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" aria-hidden="true">
      <circle cx="12" cy="8" r="3.6" {...trazo} />
      <path d="M5 20c.8-3.8 3.4-6 7-6s6.2 2.2 7 6" {...trazo} />
    </svg>
  );
}
