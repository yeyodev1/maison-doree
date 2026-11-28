// PayPhone (botón de pago por redirección). El token vive solo aquí, en las variables de Vercel.
// POST { items: [{ sabor, tam, cant }], cliente, regalo? }  → { url }  compra de la tienda (el total sale de los precios guardados)
//   regalo = { para, de, mensaje }: carta escrita a mano, gratis (ya no se pide el motivo)
// POST { monto, concepto, cliente }                → { url }  cobro de monto libre (/pagar?monto=)
// GET ?id=&clientTransactionId=                    → estado del pago (confirma; PayPhone reversa si no se confirma en 5 min)
import { FLAVORS } from '../src/data.js'
import { SIZES, TX_ID, guardarPedido, json, leerPedido, leerPrecios, type Pedido, type Regalo, type SizeId } from './_lib.js'

const API = 'https://pay.payphonetodoesposible.com/api/button'
const IVA = 0.15 // los precios de Maison Dorée incluyen IVA

function auth() {
  const token = process.env.PAYPHONE_TOKEN
  const storeId = process.env.PAYPHONE_STORE_ID
  if (!token || !storeId) throw new Error('Faltan PAYPHONE_TOKEN / PAYPHONE_STORE_ID')
  return { storeId, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } }
}

const texto = (v: unknown, max: number) => String(v ?? '').trim().slice(0, max)

// PayPhone exige el teléfono con código de país: 0991234567 → +593991234567
function telefono(v: unknown) {
  const d = String(v ?? '').replace(/\D/g, '')
  const n = d.startsWith('593') ? d : d.startsWith('0') ? `593${d.slice(1)}` : d.length === 9 ? `593${d}` : d
  return /^\d{11,15}$/.test(n) ? `+${n}` : ''
}
console.assert(telefono('099 123 4567') === '+593991234567' && telefono('+593991234567') === '+593991234567' && telefono('12') === '')

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
  const c = (body.cliente ?? {}) as Record<string, unknown>
  const cliente = {
    nombre: texto(c.nombre, 80),
    telefono: telefono(c.telefono),
    email: texto(c.email, 120),
    direccion: texto(c.direccion, 200),
    ciudad: texto(c.ciudad, 60),
  }

  let cents: number
  let detalle: string
  let regalo: Regalo | undefined
  if (Array.isArray(body.items)) {
    const precios = await leerPrecios()
    const lineas: string[] = []
    cents = 0
    for (const it of (body.items as Record<string, unknown>[]).slice(0, 50)) {
      const flavor = FLAVORS.find((f) => f.id === it.sabor)
      const tam = String(it.tam) as SizeId
      const cant = Math.floor(Number(it.cant))
      // Al público solo se vende la botella de 750 ml (Douglas, 28 nov 2026)
      if (!flavor || tam !== '750' || !(cant >= 1 && cant <= 99)) return json({ error: 'Revisa los productos del pedido.' }, 400)
      cents += Math.round(precios[tam] * 100) * cant
      lineas.push(`${cant}× ${flavor.name} ${SIZES[tam]}`)
    }
    if (!lineas.length) return json({ error: 'Agrega al menos una botella.' }, 400)
    if (!cliente.nombre || !cliente.telefono || !cliente.direccion) return json({ error: 'Completa nombre, teléfono (ej. 0991234567) y dirección de entrega.' }, 400)
    detalle = lineas.join(', ')
    if (body.regalo) {
      const r = body.regalo as Record<string, unknown>
      regalo = { para: texto(r.para, 80), de: texto(r.de, 80), motivo: texto(r.motivo, 40), mensaje: texto(r.mensaje, 600) }
      if (!regalo.para || !regalo.de || !regalo.mensaje)
        return json({ error: 'Completa los datos de la carta: para quién, de parte de quién y el mensaje.' }, 400)
      detalle += ' · Regalo con carta'
    }
  } else {
    cents = Math.round(Number(body.monto) * 100)
    detalle = texto(body.concepto, 100) || 'Pedido Maison Dorée'
  }
  if (!Number.isFinite(cents) || cents < 100 || cents > 1_000_000) return json({ error: 'El monto debe estar entre $1 y $10.000.' }, 400)

  const { storeId, headers } = auth()
  const base = Math.round(cents / (1 + IVA))
  const origin = new URL(request.url).origin
  const id = `MD-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`
  const res = await fetch(`${API}/Prepare`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      amount: cents,
      amountWithTax: base,
      tax: cents - base,
      currency: 'USD',
      storeId,
      reference: detalle.slice(0, 100),
      clientTransactionId: id,
      responseUrl: `${origin}/pay-response`,
      cancellationUrl: `${origin}/pay-response`,
      ...(cliente.email && { email: cliente.email }),
      ...(cliente.telefono && { phoneNumber: cliente.telefono }),
    }),
  })
  const data = (await res.json().catch(() => ({}))) as { payWithCard?: string; message?: string }
  if (!res.ok || !data.payWithCard) {
    console.error('PayPhone Prepare', res.status, data)
    return json({ error: data.message || 'No pudimos iniciar el pago. Intenta de nuevo.' }, 502)
  }
  await guardarPedido({ id, fecha: new Date().toISOString(), estado: 'Pendiente', total: cents / 100, detalle, cliente, ...(regalo && { regalo }) })
  return json({ url: data.payWithCard })
}

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams
  const id = Number(q.get('id'))
  const clientTxId = q.get('clientTransactionId') ?? ''
  if (!Number.isInteger(id) || id <= 0 || !TX_ID.test(clientTxId)) return json({ status: 'Canceled' })

  const res = await fetch(`${API}/V2/Confirm`, { method: 'POST', headers: auth().headers, body: JSON.stringify({ id, clientTxId }) })
  const d = (await res.json().catch(() => ({}))) as Record<string, unknown>
  if (!res.ok) {
    console.error('PayPhone Confirm', res.status, d)
    return json({ status: 'Error', message: d.message || 'No pudimos confirmar el pago.' }, 502)
  }

  const pedido = await leerPedido(clientTxId)
  if (pedido && pedido.estado === 'Pendiente') {
    const p: Pedido = {
      ...pedido,
      estado: d.transactionStatus === 'Approved' ? 'Approved' : 'Canceled',
      autorizacion: d.authorizationCode as string | undefined,
      transaccion: d.transactionId as number | undefined,
      tarjeta: d.cardBrand ? `${d.cardBrand} ···· ${d.lastDigits}` : undefined,
    }
    await guardarPedido(p)
  }

  // Solo lo que la página necesita mostrar
  return json({
    status: d.transactionStatus, // Approved | Canceled
    amount: Number(d.amount) / 100,
    reference: d.reference,
    authorizationCode: d.authorizationCode,
    transactionId: d.transactionId,
    cardBrand: d.cardBrand,
    lastDigits: d.lastDigits,
    message: d.message,
  })
}
