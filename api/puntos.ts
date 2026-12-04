// Puntos de venta ("Dónde encontrarnos").
// GET: la lista pública (mientras nadie la edite desde /admin, la de src/data.ts).
// PUT (admin): { puntos: [{ nombre, ciudad, mapa? }] } reemplaza la lista completa.
import { PUNTOS } from '../src/data.js'
import { esAdmin, guardarPuntos, json, leerPuntos, type Punto } from './_lib.js'

const texto = (v: unknown, max: number) => String(v ?? '').trim().replace(/\s+/g, ' ').slice(0, max)

// Solo links https (Google Maps u otro): nada de javascript: ni http en la página pública
function mapaValido(v: unknown) {
  const s = String(v ?? '').trim()
  if (!s) return ''
  try {
    return new URL(s).protocol === 'https:' ? s.slice(0, 300) : null
  } catch {
    return null
  }
}
console.assert(mapaValido('https://maps.app.goo.gl/x') === 'https://maps.app.goo.gl/x' && mapaValido('javascript:alert(1)') === null && mapaValido('') === '')

export async function GET() {
  return json((await leerPuntos()) ?? PUNTOS)
}

export async function PUT(request: Request) {
  if (!(await esAdmin(request))) return json({ error: 'Inicia sesión.' }, 401)
  const body = (await request.json().catch(() => ({}))) as { puntos?: unknown }
  if (!Array.isArray(body.puntos) || body.puntos.length > 200) return json({ error: 'Lista inválida.' }, 400)
  const puntos: Punto[] = []
  for (const raw of body.puntos as Record<string, unknown>[]) {
    const nombre = texto(raw?.nombre, 60)
    const ciudad = texto(raw?.ciudad, 40)
    const mapa = mapaValido(raw?.mapa)
    if (!nombre || !ciudad) return json({ error: 'Cada punto necesita nombre y ciudad.' }, 400)
    if (mapa === null) return json({ error: `El link del mapa de «${nombre}» no es válido. Copia el link de Google Maps (empieza con https://).` }, 400)
    puntos.push({ nombre, ciudad, ...(mapa && { mapa }) })
  }
  await guardarPuntos(puntos)
  return json(puntos)
}
