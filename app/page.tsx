"use client";

import { useEffect } from "react";
import { supabase } from "@/lib/api";

// Entrada: con sesión va al catálogo; sin sesión, al inicio de sesión.
export default function Inicio() {
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      window.location.replace(data.session ? "/catalogo/" : "/login/");
    });
  }, []);
  return <p role="status">Cargando…</p>;
}
