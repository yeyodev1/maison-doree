// Compartido por las funciones de /api (el "_" hace que Vercel no lo publique como ruta)
import { createHmac, timingSafeEqual } from 'node:crypto'
import { del, get, list, put } from '@vercel/blob'

export const json = (body: unknown, status = 200, headers: Record<string, string> = {}) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store', ...headers } })

// Precio base de venta al público (PVP de Douglas, IVA incluido), igual para todos los sabores
export const SIZES = { '750': '750 ml', '375': '375 ml', '160': '160 ml' } as const
export type SizeId = keyof typeof SIZES
export type Precios = Record<SizeId, number>
const PRECIO_BASE: Precios = { '750': 25, '375': 10, '160': 5 }

async function leer<T>(pathname: string): Promise<T | null> {
  const r = await get(pathname, { access: 'private', useCache: false })
  return r ? ((await new Response(r.stream).json()) as T) : null
}

export const guardar = (pathname: string, data: unknown) =>
  put(pathname, JSON.stringify(data), { access: 'private', allowOverwrite: true, contentType: 'application/json' })

export const leerPrecios = async (): Promise<Precios> => ({ ...PRECIO_BASE, ...(await leer<Partial<Precios>>('config/precios.json')) })

// Archivos privados (audios y fotos de reseñas): se sirven por /api/media
export const leerArchivo = (pathname: string) => get(pathname, { access: 'private', useCache: false })
export const subirArchivo = (pathname: string, file: Blob) =>
  put(pathname, file, { access: 'private', allowOverwrite: true, contentType: file.type || undefined })
export const borrarArchivo = (pathname?: string) => (pathname ? del(pathname).catch(() => {}) : Promise.resolve())

// Reseñas de clientes: una lista ordenada en config/resenas.json
export interface Resena {
  id: string
  nombre: string
  instagram?: string
  sabor?: string
  texto: string
  audio?: string // pathname del blob
  foto?: string
  visible: boolean
}
export const leerResenas = async () => (await leer<Resena[]>('config/resenas.json')) ?? []
export const guardarResenas = (r: Resena[]) => guardar('config/resenas.json', r)

// Puntos de venta: una lista en config/puntos.json (null = aún no se editó desde /admin)
export interface Punto {
  nombre: string
  ciudad: string
  mapa?: string // link de Google Maps
}
export const leerPuntos = () => leer<Punto[]>('config/puntos.json')
export const guardarPuntos = (p: Punto[]) => guardar('config/puntos.json', p)

// Pedidos: un archivo por transacción, así dos compras a la vez no se pisan
export interface Pedido {
  id: string
  fecha: string
  estado: 'Pendiente' | 'Approved' | 'Canceled'
  total: number
  detalle: string
  cliente: { nombre?: string; telefono?: string; email?: string; direccion?: string; ciudad?: string }
  regalo?: Regalo // carta escrita a mano (gratis)
  factura?: Factura // sin esto, consumidor final
  acepto?: { version: string; fecha: string } // términos y autorización de datos (/condiciones)
  entrega?: Entrega
  guia?: string // número de guía de Servientrega
  autorizacion?: string
  transaccion?: number
  tarjeta?: string
}
export const ENTREGAS = ['Por preparar', 'Carta lista', 'Enviado', 'Entregado'] as const
export type Entrega = (typeof ENTREGAS)[number]

export interface Regalo {
  para: string
  de: string
  motivo: string
  mensaje: string
}

export interface Factura {
  ruc: string // cédula (10) o RUC (13)
  razon: string
  email: string
  direccion: string
}

export const TX_ID = /^MD-\d{13}-[0-9a-f]{8}$/
export const leerPedido = (id: string) => leer<Pedido>(`pedidos/${id}.json`)
export const guardarPedido = (p: Pedido) => guardar(`pedidos/${p.id}.json`, p)

// shortcut: lee los 200 pedidos más recientes uno por uno; si pasan de miles, pasar a una base de datos
export async function listarPedidos(): Promise<Pedido[]> {
  const { blobs } = await list({ prefix: 'pedidos/', limit: 1000 })
  const recientes = blobs.sort((a, b) => +b.uploadedAt - +a.uploadedAt).slice(0, 200)
  const pedidos = await Promise.all(recientes.map((b) => leer<Pedido>(b.pathname)))
  return pedidos.filter((p): p is Pedido => !!p).sort((a, b) => b.fecha.localeCompare(a.fecha))
}

// Sesión del panel: cookie firmada con ADMIN_SECRET, dura 12 h
const COOKIE = 'md_admin'
const firma = (exp: string) => createHmac('sha256', process.env.ADMIN_SECRET ?? '').update(exp).digest('hex')

export function cookieSesion() {
  const exp = String(Date.now() + 12 * 3600_000)
  return `${COOKIE}=${exp}.${firma(exp)}; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=43200`
}
export const cookieSalir = `${COOKIE}=; Path=/api; HttpOnly; Secure; SameSite=Strict; Max-Age=0`

const igual = (a: string, b: string) => a.length === b.length && timingSafeEqual(Buffer.from(a), Buffer.from(b))

export function esAdmin(request: Request) {
  if (!process.env.ADMIN_SECRET) return false
  const valor = request.headers.get('cookie')?.match(new RegExp(`${COOKIE}=([^;]+)`))?.[1] ?? ''
  const [exp = '', sig = ''] = valor.split('.')
  return Number(exp) > Date.now() && igual(sig, firma(exp))
}

export function credencialesOk(email: unknown, password: unknown) {
  const e = process.env.ADMIN_EMAIL ?? ''
  const p = process.env.ADMIN_PASSWORD ?? ''
  return !!e && !!p && igual(String(email ?? '').trim().toLowerCase(), e.toLowerCase()) && igual(String(password ?? ''), p)
}
