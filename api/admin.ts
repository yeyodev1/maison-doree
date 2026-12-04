// POST { email, password }: entrar al panel. DELETE: salir. GET: pedidos (solo admin). PATCH: entrega de un pedido.
import { ENTREGAS, TX_ID, cookieSalir, cookieSesion, credencialesOk, esAdmin, guardarPedido, json, leerPedido, listarPedidos, type Entrega } from './_lib.js'

export async function POST(request: Request) {
  const { email, password } = (await request.json().catch(() => ({}))) as Record<string, unknown>
  const u = await credencialesOk(email, password)
  if (!u) {
    await new Promise((r) => setTimeout(r, 800)) // frena intentos a ciegas
    return json({ error: 'Correo o contraseña incorrectos.' }, 401)
  }
  return json({ ok: true }, 200, { 'Set-Cookie': cookieSesion(u) })
}

export async function DELETE() {
  return json({ ok: true }, 200, { 'Set-Cookie': cookieSalir })
}

export async function GET(request: Request) {
  if (!(await esAdmin(request))) return json({ error: 'Inicia sesión.' }, 401)
  return json(await listarPedidos())
}

// PATCH { id, entrega, guia }: estado de entrega del pedido (para quien arma la caja y escribe la carta)
export async function PATCH(request: Request) {
  if (!(await esAdmin(request))) return json({ error: 'Inicia sesión.' }, 401)
  const { id, entrega, guia } = (await request.json().catch(() => ({}))) as Record<string, unknown>
  if (!TX_ID.test(String(id)) || !ENTREGAS.includes(entrega as Entrega)) return json({ error: 'Datos inválidos.' }, 400)
  const p = await leerPedido(String(id))
  if (!p) return json({ error: 'No encontramos el pedido.' }, 404)
  const actualizado = { ...p, entrega: entrega as Entrega, guia: String(guia ?? '').trim().slice(0, 40) || undefined }
  await guardarPedido(actualizado)
  return json(actualizado)
}
