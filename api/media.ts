// GET ?p=resenas/...: sirve audios y fotos de reseñas guardados en el Blob privado.
// Responde a Range (206) porque Safari no reproduce audio sin eso.
import { leerArchivo } from './_lib.js'

const RUTA = /^resenas\/[a-z0-9-]+-(audio|foto)-\d+\.[a-z0-9]{2,5}$/

export async function GET(request: Request) {
  const p = new URL(request.url).searchParams.get('p') ?? ''
  if (!RUTA.test(p)) return new Response('No encontrado', { status: 404 })
  const r = await leerArchivo(p)
  if (!r || !r.stream) return new Response('No encontrado', { status: 404 })

  // shortcut: carga el archivo entero en memoria (≤ 4 MB); si llegan videos, servir por URL firmada
  const buf = new Uint8Array(await new Response(r.stream).arrayBuffer())
  const headers: Record<string, string> = {
    'Content-Type': r.blob.contentType || 'application/octet-stream',
    'Cache-Control': 'public, max-age=31536000, immutable', // el nombre cambia en cada subida
    'Accept-Ranges': 'bytes',
  }
  const rg = rango(request.headers.get('range'), buf.length)
  if (!rg) return new Response(buf, { headers: { ...headers, 'Content-Length': String(buf.length) } })
  if (rg === 'fuera') return new Response(null, { status: 416, headers: { 'Content-Range': `bytes */${buf.length}` } })
  const [start, end] = rg
  return new Response(buf.slice(start, end + 1), {
    status: 206,
    headers: { ...headers, 'Content-Range': `bytes ${start}-${end}/${buf.length}`, 'Content-Length': String(end - start + 1) },
  })
}

// "bytes=a-b" → [inicio, fin] inclusivos; null = sin rango (archivo completo); 'fuera' = 416
function rango(h: string | null, total: number): [number, number] | 'fuera' | null {
  const m = h?.match(/^bytes=(\d*)-(\d*)$/)
  if (!m || (m[1] === '' && m[2] === '')) return null
  const start = m[1] === '' ? Math.max(0, total - Number(m[2])) : Number(m[1])
  const end = m[1] === '' || m[2] === '' ? total - 1 : Math.min(Number(m[2]), total - 1)
  return start > end || start >= total ? 'fuera' : [start, end]
}
console.assert(
  JSON.stringify([rango('bytes=0-', 10), rango('bytes=0-1', 10), rango('bytes=-3', 10), rango('bytes=20-', 10), rango(null, 10)]) ===
    JSON.stringify([[0, 9], [0, 1], [7, 9], 'fuera', null]),
)
