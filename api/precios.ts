// GET: precios públicos de la tienda. GET ?tipo=mayorista: precios de distribuidores.
// PUT (solo admin): { '750': 20, '375': 10, '160': 5 } (con ?tipo=mayorista guarda los de distribuidores)
import { MAYORISTA_JSON, SIZES, esAdmin, guardar, json, leerMayorista, leerPrecios, type Precios, type SizeId } from './_lib.js'

const esMayorista = (request: Request) => new URL(request.url).searchParams.get('tipo') === 'mayorista'

export async function GET(request: Request) {
  return json(esMayorista(request) ? await leerMayorista() : await leerPrecios())
}

export async function PUT(request: Request) {
  if (!esAdmin(request)) return json({ error: 'Inicia sesión.' }, 401)
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
  const precios = {} as Precios
  for (const id of Object.keys(SIZES) as SizeId[]) {
    const n = Math.round(Number(body[id]) * 100) / 100
    if (!Number.isFinite(n) || n < 1 || n > 1000) return json({ error: `Precio inválido para ${SIZES[id]} (entre $1 y $1.000).` }, 400)
    precios[id] = n
  }
  await guardar(esMayorista(request) ? MAYORISTA_JSON : 'config/precios.json', precios)
  return json(precios)
}
