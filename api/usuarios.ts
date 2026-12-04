// Usuarios del panel /admin (solo con sesión).
// GET → { yo, usuarios: [{ email, nombre, creado }] }
// POST { nombre, email, clave }: agrega un usuario
// PATCH { email, clave, actual? }: cambia la contraseña (la propia exige la actual) → renueva la cookie si es la propia
// DELETE ?email=: elimina (no a uno mismo ni al último)
import { MIN_CLAVE, cifrar, claveOk, cookieSesion, guardarUsuarios, json, leerUsuarios, normalizarEmail, sesion, type Usuario } from './_lib.js'

const publico = (u: Usuario) => ({ email: u.email, nombre: u.nombre, creado: u.creado })
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const claveInvalida = (c: unknown) =>
  typeof c !== 'string' || c.length < MIN_CLAVE || c.length > 100 ? `La contraseña debe tener entre ${MIN_CLAVE} y 100 caracteres.` : ''

export async function GET(request: Request) {
  const yo = await sesion(request)
  if (!yo) return json({ error: 'Inicia sesión.' }, 401)
  return json({ yo: publico(yo), usuarios: (await leerUsuarios()).map(publico) })
}

export async function POST(request: Request) {
  if (!(await sesion(request))) return json({ error: 'Inicia sesión.' }, 401)
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>
  const email = normalizarEmail(b.email)
  const nombre = String(b.nombre ?? '').trim().slice(0, 60)
  if (!nombre || !EMAIL.test(email)) return json({ error: 'Pon el nombre y un correo válido.' }, 400)
  const mal = claveInvalida(b.clave)
  if (mal) return json({ error: mal }, 400)
  const lista = await leerUsuarios()
  if (lista.some((u) => u.email === email)) return json({ error: 'Ya existe un usuario con ese correo.' }, 409)
  lista.push({ email, nombre, ...cifrar(String(b.clave)), creado: new Date().toISOString() })
  await guardarUsuarios(lista)
  return json({ usuarios: lista.map(publico) })
}

export async function PATCH(request: Request) {
  const yo = await sesion(request)
  if (!yo) return json({ error: 'Inicia sesión.' }, 401)
  const b = (await request.json().catch(() => ({}))) as Record<string, unknown>
  const email = normalizarEmail(b.email) || yo.email
  const lista = await leerUsuarios()
  const u = lista.find((x) => x.email === email)
  if (!u) return json({ error: 'Ese usuario ya no existe.' }, 404)
  const propia = u.email === yo.email
  if (propia && !claveOk(u, b.actual)) return json({ error: 'La contraseña actual no es correcta.' }, 400)
  const mal = claveInvalida(b.clave)
  if (mal) return json({ error: mal }, 400)
  Object.assign(u, cifrar(String(b.clave)))
  await guardarUsuarios(lista)
  // Cambiar la contraseña cierra las otras sesiones de ese usuario; la propia sigue abierta con una cookie nueva
  return json({ ok: true }, 200, propia ? { 'Set-Cookie': cookieSesion(u) } : {})
}

export async function DELETE(request: Request) {
  const yo = await sesion(request)
  if (!yo) return json({ error: 'Inicia sesión.' }, 401)
  const email = normalizarEmail(new URL(request.url).searchParams.get('email'))
  if (email === yo.email) return json({ error: 'No puedes eliminar tu propio usuario.' }, 400)
  const lista = await leerUsuarios()
  if (!lista.some((u) => u.email === email)) return json({ error: 'Ese usuario ya no existe.' }, 404)
  const resto = lista.filter((u) => u.email !== email)
  await guardarUsuarios(resto)
  return json({ usuarios: resto.map(publico) })
}
