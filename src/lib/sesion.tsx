"use client";

import { useEffect, useState, type ReactNode } from "react";
import { useRouter } from "next/navigation";
import { supabase } from "@/lib/api";

export type Rol = "administrador" | "mediador" | "docente" | "consulta";
export type Usuario = { id: string; nombre: string; rol: Rol };

export const PUEDE_EDITAR_CATALOGO: Rol[] = ["administrador"];
export const PUEDE_PRESTAR: Rol[] = ["administrador", "mediador"];
export const ROL: Record<Rol, string> = {
  administrador: "Administración",
  mediador: "Mediación",
  docente: "Docente",
  consulta: "Consulta",
};

// Lee la sesión y el perfil de la persona conectada. Se actualiza al entrar o salir.
export function useUsuario() {
  const [cargando, setCargando] = useState(true);
  const [usuario, setUsuario] = useState<Usuario | null>(null);

  useEffect(() => {
    let vigente = true;
    async function cargar() {
      const { data } = await supabase.auth.getSession();
      const uid = data.session?.user.id;
      if (!uid) {
        if (vigente) { setUsuario(null); setCargando(false); }
        return;
      }
      const { data: perfil } = await supabase.from("perfiles").select("id,nombre,rol").eq("id", uid).eq("activo", true).maybeSingle();
      if (!vigente) return;
      setUsuario(perfil ? { id: perfil.id, nombre: perfil.nombre, rol: perfil.rol as Rol } : null);
      setCargando(false);
    }
    cargar();
    const { data: suscripcion } = supabase.auth.onAuthStateChange(() => { cargar(); });
    return () => { vigente = false; suscripcion.subscription.unsubscribe(); };
  }, []);

  return { cargando, usuario };
}

// Envuelve una pantalla: sin sesión va al inicio de sesión; sin el rol adecuado muestra un aviso.
export function Protegido({ roles, children }: { roles?: Rol[]; children: ReactNode }) {
  const router = useRouter();
  const { cargando, usuario } = useUsuario();

  useEffect(() => {
    if (!cargando && !usuario) router.replace("/login/");
  }, [cargando, usuario, router]);

  if (cargando) return <p role="status">Cargando…</p>;
  if (!usuario) return null;
  if (roles && !roles.includes(usuario.rol)) {
    return <p className="error" role="alert">Tu rol no permite esta pantalla.</p>;
  }
  return <>{children}</>;
}
