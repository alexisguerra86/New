"use client";

import { useState, type FormEvent } from "react";
import { CONFIGURADO, supabase } from "@/lib/api";

export default function Login() {
  const [correo, setCorreo] = useState("");
  const [clave, setClave] = useState("");
  const [error, setError] = useState("");
  const [enviando, setEnviando] = useState(false);

  async function entrar(e: FormEvent) {
    e.preventDefault();
    setError("");
    setEnviando(true);
    const { error: err } = await supabase.auth.signInWithPassword({ email: correo.trim(), password: clave });
    setEnviando(false);
    // Mensaje genérico: no revelamos si falló el correo o la clave.
    if (err) { setError("Correo o clave no válidos. Revisa y vuelve a intentar."); return; }
    window.location.assign("/catalogo/");
  }

  return (
    <section className="formulario" style={{ maxWidth: 420, margin: "2rem auto" }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/brand/dado.png" alt="" width={96} height={96} style={{ margin: "0 auto" }} />
      <h1 style={{ textAlign: "center" }}>Entrar</h1>
      {!CONFIGURADO && <p className="error" role="alert">Falta conectar la base de datos en la configuración de la publicación.</p>}
      {error && <p className="error" role="alert">{error}</p>}
      <form onSubmit={entrar}>
        <div><label htmlFor="correo">Correo</label><input id="correo" type="email" autoComplete="username" className="campo" value={correo} onChange={(e) => setCorreo(e.target.value)} required /></div>
        <div><label htmlFor="clave">Clave</label><input id="clave" type="password" autoComplete="current-password" className="campo" value={clave} onChange={(e) => setClave(e.target.value)} required /></div>
        <div><button className="btn" type="submit" disabled={enviando || !CONFIGURADO}>{enviando ? "Entrando…" : "Entrar"}</button></div>
      </form>
    </section>
  );
}
