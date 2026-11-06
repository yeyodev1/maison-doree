// PayPhone (botón de pago por redirección). El token vive solo aquí, en las variables de Vercel.
// POST { monto, concepto, email?, telefono? } → { url }  (prepara el pago y devuelve el link de PayPhone)
// GET ?id=&clientTransactionId=                → estado del pago (confirma la transacción; PayPhone la reversa si no se confirma en 5 min)
const API = 'https://pay.payphonetodoesposible.com/api/button'
const IVA = 0.15 // los precios de Maison Dorée incluyen IVA

const json = (body: unknown, status = 200) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } })

function auth() {
  const token = process.env.PAYPHONE_TOKEN
  const storeId = process.env.PAYPHONE_STORE_ID
  if (!token || !storeId) throw new Error('Faltan PAYPHONE_TOKEN / PAYPHONE_STORE_ID')
  return { token, storeId, headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' } }
}

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as Record<string, unknown>
  const cents = Math.round(Number(body.monto) * 100)
  if (!Number.isFinite(cents) || cents < 100 || cents > 1_000_000) return json({ error: 'El monto debe estar entre $1 y $10.000.' }, 400)
  const concepto = String(body.concepto ?? '').trim().slice(0, 100) || 'Pedido Maison Dorée'
  const email = String(body.email ?? '').trim().slice(0, 120)
  const telefono = String(body.telefono ?? '').replace(/[^\d+]/g, '').slice(0, 15)

  const { storeId, headers } = auth()
  const base = Math.round(cents / (1 + IVA))
  const origin = new URL(request.url).origin
  const res = await fetch(`${API}/Prepare`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      amount: cents,
      amountWithTax: base,
      tax: cents - base,
      currency: 'USD',
      storeId,
      reference: concepto,
      clientTransactionId: `MD-${Date.now()}-${crypto.randomUUID().slice(0, 8)}`,
      responseUrl: `${origin}/pay-response`,
      cancellationUrl: `${origin}/pay-response`,
      ...(email && { email }),
      ...(telefono && { phoneNumber: telefono }),
    }),
  })
  const data = (await res.json().catch(() => ({}))) as { payWithCard?: string; message?: string }
  if (!res.ok || !data.payWithCard) {
    console.error('PayPhone Prepare', res.status, data)
    return json({ error: data.message || 'No pudimos iniciar el pago. Intenta de nuevo.' }, 502)
  }
  return json({ url: data.payWithCard })
}

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams
  const id = Number(q.get('id'))
  const clientTxId = q.get('clientTransactionId') ?? ''
  if (!Number.isInteger(id) || id <= 0 || !clientTxId) return json({ status: 'Canceled' })

  const res = await fetch(`${API}/V2/Confirm`, { method: 'POST', headers: auth().headers, body: JSON.stringify({ id, clientTxId }) })
  const d = (await res.json().catch(() => ({}))) as Record<string, unknown>
  if (!res.ok) {
    console.error('PayPhone Confirm', res.status, d)
    return json({ status: 'Error', message: d.message || 'No pudimos confirmar el pago.' }, 502)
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
    date: d.date,
    message: d.message,
  })
}
