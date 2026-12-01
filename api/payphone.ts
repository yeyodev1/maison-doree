// PayPhone, Cajita de Pagos (https://docs.payphone.app/cajita-de-pagos): el cliente paga dentro de /pagar, sin salir de la web.
// POST { items: [{ sabor, tam, cant }], cliente, regalo?, factura? }
//   tam: '750' (botella) o 'caja-750' | 'caja-375' | 'caja-160' (caja para eventos de un sabor, precio fijo con envío incluido)
//   factura = { ruc, razon, email, direccion }: sin factura sale a consumidor final
//   → { cajita }  compra de la tienda (el total sale de los precios guardados)
//   regalo = { para, de, mensaje }: carta escrita a mano, gratis (ya no se pide el motivo)
// POST { monto, concepto, cliente }                → { cajita }  cobro de monto libre (/pagar?monto=)
//   cajita = parámetros de new PPaymentButtonBox(...). Incluye el token: la Cajita lo usa en el navegador por diseño y
//   PayPhone solo la abre en el "Dominio Web" registrado en su app de Developer.
// GET ?id=&clientTransactionId=                    → estado del pago (confirma; PayPhone reversa si no se confirma en 5 min)
//   PayPhone vuelve a la "URL de Respuesta" de su app (debe ser <dominio>/pay-response).
import { CAJA_EVENTO, FLAVORS, TERMINOS_VERSION } from '../src/data.js'
import { SIZES, TX_ID, guardarPedido, json, leerPedido, leerPrecios, type Factura, type Pedido, type Regalo, type SizeId } from './_lib.js'

const CONFIRM = 'https://paymentbox.payphonetodoesposible.com/api/confirm'
const IVA = 0.15 // los precios de Maison Dorée incluyen IVA

function auth() {
  const token = process.env.PAYPHONE_TOKEN
  const storeId = process.env.PAYPHONE_STORE_ID
  if (!token || !storeId) throw new Error('Faltan PAYPHONE_TOKEN / PAYPHONE_STORE_ID')
  return { token, storeId, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } }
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
  let factura: Factura | undefined
  if (Array.isArray(body.items)) {
    const precios = await leerPrecios()
    const lineas: string[] = []
    cents = 0
    for (const it of (body.items as Record<string, unknown>[]).slice(0, 50)) {
      const flavor = FLAVORS.find((f) => f.id === it.sabor)
      const tam = String(it.tam)
      const cant = Math.floor(Number(it.cant))
      // Al público: botella de 750 ml suelta o cajas para eventos en las tres presentaciones (Douglas, 1 dic 2026)
      const caja = /^caja-(750|375|160)$/.exec(tam)?.[1] as SizeId | undefined
      if (!flavor || (tam !== '750' && !caja) || !(cant >= 1 && cant <= 99)) return json({ error: 'Revisa los productos del pedido.' }, 400)
      if (caja) {
        cents += CAJA_EVENTO.precio * 100 * cant
        lineas.push(`${cant}× Caja eventos ${CAJA_EVENTO.botellas[caja]} × ${flavor.name} ${SIZES[caja]}`)
      } else {
        cents += Math.round(precios[tam as SizeId] * 100) * cant
        lineas.push(`${cant}× ${flavor.name} ${SIZES[tam as SizeId]}`)
      }
    }
    if (!lineas.length) return json({ error: 'Agrega al menos una botella.' }, 400)
    // El cliente debe aceptar la versión vigente de /condiciones; queda guardada en el pedido
    if (body.acepta !== TERMINOS_VERSION) return json({ error: 'Acepta los términos y condiciones y la autorización de datos para continuar.' }, 400)
    if (!cliente.nombre || !cliente.telefono || !cliente.direccion) return json({ error: 'Completa nombre, teléfono (ej. 0991234567) y dirección de entrega.' }, 400)
    detalle = lineas.join(', ')
    if (body.regalo) {
      const r = body.regalo as Record<string, unknown>
      regalo = { para: texto(r.para, 80), de: texto(r.de, 80), motivo: texto(r.motivo, 40), mensaje: texto(r.mensaje, 600) }
      if (!regalo.para || !regalo.de || !regalo.mensaje)
        return json({ error: 'Completa los datos de la carta: para quién, de parte de quién y el mensaje.' }, 400)
      detalle += ' · Regalo con carta'
    }
    if (body.factura) {
      const f = body.factura as Record<string, unknown>
      factura = { ruc: String(f.ruc ?? '').replace(/\D/g, ''), razon: texto(f.razon, 120), email: texto(f.email, 120), direccion: texto(f.direccion, 200) }
      // Ecuador: cédula 10 dígitos, RUC 13
      if (!/^(\d{10}|\d{13})$/.test(factura.ruc) || !factura.razon || !factura.email || !factura.direccion)
        return json({ error: 'Completa los datos de facturación: cédula o RUC (10 o 13 números), nombre o razón social, correo y dirección.' }, 400)
    }
  } else {
    cents = Math.round(Number(body.monto) * 100)
    detalle = texto(body.concepto, 100) || 'Pedido Maison Dorée'
  }
  if (!Number.isFinite(cents) || cents < 100 || cents > 1_000_000) return json({ error: 'El monto debe estar entre $1 y $10.000.' }, 400)

  const { token, storeId } = auth()
  const base = Math.round(cents / (1 + IVA))
  const id = `MD-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`
  await guardarPedido({ id, fecha: new Date().toISOString(), estado: 'Pendiente', total: cents / 100, detalle, cliente, ...(regalo && { regalo }), ...(factura && { factura }), ...(Array.isArray(body.items) && { acepto: { version: TERMINOS_VERSION, fecha: new Date().toISOString() } }) })
  return json({
    cajita: {
      token,
      storeId,
      clientTransactionId: id,
      amount: cents,
      amountWithTax: base,
      tax: cents - base,
      currency: 'USD',
      reference: detalle.slice(0, 100),
      lang: 'es',
      timeZone: -5,
      ...(cliente.email && { email: cliente.email }),
      ...(cliente.telefono && { phoneNumber: cliente.telefono }),
    },
  })
}

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams
  const id = Number(q.get('id'))
  const clientTxId = q.get('clientTransactionId') ?? ''
  if (!Number.isInteger(id) || id <= 0 || !TX_ID.test(clientTxId)) return json({ status: 'Canceled' })

  const res = await fetch(CONFIRM, { method: 'POST', headers: auth().headers, body: JSON.stringify({ id, clientTxId }) })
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
