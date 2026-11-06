// POST { email, password }: entrar al panel. DELETE: salir. GET: pedidos (solo admin).
import { cookieSalir, cookieSesion, credencialesOk, esAdmin, json, listarPedidos } from './_lib.js'

export async function POST(request: Request) {
  const { email, password } = (await request.json().catch(() => ({}))) as Record<string, unknown>
  if (!credencialesOk(email, password)) {
    await new Promise((r) => setTimeout(r, 800)) // frena intentos a ciegas
    return json({ error: 'Correo o contraseña incorrectos.' }, 401)
  }
  return json({ ok: true }, 200, { 'Set-Cookie': cookieSesion() })
}

export async function DELETE() {
  return json({ ok: true }, 200, { 'Set-Cookie': cookieSalir })
}

export async function GET(request: Request) {
  if (!esAdmin(request)) return json({ error: 'Inicia sesión.' }, 401)
  return json(await listarPedidos())
}
