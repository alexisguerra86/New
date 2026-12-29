import { redirect } from "next/navigation";
import { conUsuario } from "./db";
import { clienteSupabase } from "./supabase-servidor";

export type Rol = "administrador" | "mediador" | "docente" | "consulta";

export type Usuario = { id: string; nombre: string; rol: Rol };

// Devuelve el usuario con sesión y perfil activo, o null.
export async function usuarioActual(): Promise<Usuario | null> {
  const supabase = await clienteSupabase();
  const { data } = await supabase.auth.getUser();
  if (!data.user) return null;
  const uid = data.user.id;
  // Se lee el propio perfil como el usuario, así RLS también se aplica aquí.
  const perfil = await conUsuario(uid, async (q) => {
    const { rows } = await q.query<{ nombre: string; rol: Rol }>(
      "select nombre, rol from perfiles where id = auth.uid() and activo",
    );
    return rows[0] ?? null;
  });
  return perfil ? { id: uid, nombre: perfil.nombre, rol: perfil.rol } : null;
}

// Para páginas: exige sesión; si el rol no alcanza, vuelve al catálogo con un aviso.
export async function exigirUsuario(roles?: Rol[]): Promise<Usuario> {
  const u = await usuarioActual();
  if (!u) redirect("/login");
  if (roles && !roles.includes(u.rol)) {
    redirect("/catalogo?error=" + encodeURIComponent("Tu rol no permite esa pantalla."));
  }
  return u;
}

export const PUEDE_EDITAR_CATALOGO: Rol[] = ["administrador"];
export const PUEDE_PRESTAR: Rol[] = ["administrador", "mediador"];
