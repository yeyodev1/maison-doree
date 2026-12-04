// GET: precios públicos de la tienda. PUT (solo admin): { '750': 20, '375': 10, '160': 5 }
import { SIZES, esAdmin, guardar, json, leerPrecios, type Precios, type SizeId } from './_lib.js'

export async function GET() {
  return json(await leerPrecios())
}

export async function PUT(request: Request) {
  if (!(await esAdmin(request))) return json({ error: 'Inicia sesión.' }, 401)
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
  const precios = {} as Precios
  for (const id of Object.keys(SIZES) as SizeId[]) {
    const n = Math.round(Number(body[id]) * 100) / 100
    if (!Number.isFinite(n) || n < 1 || n > 1000) return json({ error: `Precio inválido para ${SIZES[id]} (entre $1 y $1.000).` }, 400)
    precios[id] = n
  }
  await guardar('config/precios.json', precios)
  return json(precios)
}
