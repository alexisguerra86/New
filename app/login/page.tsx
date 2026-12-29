import Image from "next/image";
import { iniciarSesion } from "@/acciones-sesion";

export const dynamic = "force-dynamic";

export default async function Login({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const { error } = await searchParams;
  return (
    <section style={{ maxWidth: 460, margin: "1.5rem auto", display: "grid", gap: "1.25rem" }}>
      <div style={{ textAlign: "center" }}>
        <Image src="/brand/icono.jpg" alt="" width={120} height={120} style={{ borderRadius: 24 }} />
        <h1>Hola, jugador</h1>
        <p style={{ margin: 0 }}>Entra con el correo y la clave que te entregó la administración de la ludoteca.</p>
      </div>
      {error && <p className="error" role="alert">{error}</p>}
      <form action={iniciarSesion} className="formulario">
        <div>
          <label htmlFor="email">Correo</label>
          <input id="email" name="email" type="email" autoComplete="username" required className="campo" />
        </div>
        <div>
          <label htmlFor="clave">Clave</label>
          <input id="clave" name="clave" type="password" autoComplete="current-password" required className="campo" />
        </div>
        <div>
          <button className="btn" type="submit">Entrar</button>
        </div>
      </form>
    </section>
  );
}
