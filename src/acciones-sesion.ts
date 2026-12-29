"use server";

import { redirect } from "next/navigation";
import { clienteSupabase } from "@/lib/supabase-servidor";

export async function iniciarSesion(f: FormData) {
  const email = String(f.get("email") ?? "").trim();
  const clave = String(f.get("clave") ?? "");
  if (!email || !clave) redirect("/login?error=" + encodeURIComponent("Escribe tu correo y tu clave."));
  const supabase = await clienteSupabase();
  const { error } = await supabase.auth.signInWithPassword({ email, password: clave });
  // Mensaje genérico: no revelamos si el correo existe.
  if (error) redirect("/login?error=" + encodeURIComponent("Correo o clave incorrectos."));
  redirect("/catalogo");
}

export async function cerrarSesion() {
  const supabase = await clienteSupabase();
  await supabase.auth.signOut();
  redirect("/login");
}
