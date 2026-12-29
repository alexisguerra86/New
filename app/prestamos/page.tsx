"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { listarPrestamosAbiertos, marcarAtrasos, MODALIDADES, type PrestamoAbierto } from "@/lib/api";
import { Protegido, PUEDE_PRESTAR } from "@/lib/sesion";

function Prestamos() {
  const params = useSearchParams();
  const ok = params.get("ok") ?? "";
  const [lista, setLista] = useState<PrestamoAbierto[] | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    (async () => {
      try {
        await marcarAtrasos();
        setLista(await listarPrestamosAbiertos());
      } catch (e) {
        setError((e as Error).message);
      }
    })();
  }, []);

  const atrasados = (lista ?? []).filter((p) => p.estado === "atrasado").length;
  return (
    <>
      <h1>Préstamos</h1>
      {ok && <p className="exito" role="status">{ok}</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <div className="fila" style={{ margin: "0.5rem 0 1rem" }}>
        <a className="btn" href="/prestamos/nuevo/">Nuevo préstamo</a>
        <a className="btn btn-sec" href="/devolver/">Registrar devolución</a>
      </div>
      {lista && (
        <p style={{ marginTop: 0 }}>
          {lista.length === 0 ? "No hay juegos prestados ahora." : `${lista.length} ${lista.length === 1 ? "juego prestado" : "juegos prestados"}`}
          {atrasados > 0 && <strong> · {atrasados} {atrasados === 1 ? "atrasado" : "atrasados"}</strong>}
        </p>
      )}
      <ul className="lista-prestamos" aria-label="Préstamos abiertos">
        {(lista ?? []).map((p) => (
          <li key={p.id} className={`prestamo ${p.estado === "atrasado" ? "prestamo-atrasado" : ""}`}>
            <div><strong>{p.juego_nombre}</strong> <span className="muted">({p.codigo_interno} · copia {p.codigo_qr})</span></div>
            <div>Prestado a <strong>{p.prestado_a}</strong> · {p.curso} · {MODALIDADES[p.modalidad] ?? p.modalidad}</div>
            <div>
              Vence el {p.fecha_prevista}{" "}
              {p.estado === "atrasado" ? <span className="etiqueta-atraso">Atrasado</span> : <span className="etiqueta-activo">En plazo</span>}
              {" · "}Préstamo n.º {p.numero}
            </div>
          </li>
        ))}
      </ul>
    </>
  );
}

export default function Pagina() {
  return <Protegido roles={PUEDE_PRESTAR}><Suspense fallback={<p>Cargando…</p>}><Prestamos /></Suspense></Protegido>;
}
