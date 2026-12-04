// Reseñas de clientes.
// GET: las visibles (el admin ve todas). Audio y foto llegan como URL de /api/media.
// POST (admin, FormData): crea o edita { id?, nombre, instagram, sabor, texto, visible, audio?, foto?, quitarAudio?, quitarFoto? }
// PUT (admin): { orden: [ids] } para reordenar. DELETE ?id= (admin)
import { FLAVORS, NEW_FLAVORS } from '../src/data.js'
import { borrarArchivo, esAdmin, guardarResenas, json, leerResenas, subirArchivo, type Resena } from './_lib.js'

const SABORES = [...FLAVORS, ...NEW_FLAVORS].map((f) => f.id as string)
const MAX_AUDIO = 4 * 1024 * 1024 // límite de cuerpo de Vercel: 4,5 MB
const MAX_FOTO = 1024 * 1024 // el panel la achica antes de subir
const media = (p?: string) => (p ? `/api/media?p=${encodeURIComponent(p)}` : undefined)
const publica = (r: Resena) => ({ ...r, audio: media(r.audio), foto: media(r.foto) })
const texto = (v: FormDataEntryValue | null, max: number) => String(v ?? '').trim().slice(0, max)
const ext = (f: File) => (f.name.match(/\.([a-z0-9]{2,5})$/i)?.[1] ?? f.type.split('/')[1] ?? 'bin').toLowerCase()

export async function GET(request: Request) {
  const todas = await leerResenas()
  const admin = await esAdmin(request)
  return json((admin ? todas : todas.filter((r) => r.visible)).map(publica))
}

export async function POST(request: Request) {
  if (!(await esAdmin(request))) return json({ error: 'Inicia sesión.' }, 401)
  const form = await request.formData().catch(() => null)
  if (!form) return json({ error: 'No pudimos leer el formulario (¿archivo de más de 4 MB?).' }, 400)

  const lista = await leerResenas()
  const id = texto(form.get('id'), 40)
  const previa = id ? lista.find((r) => r.id === id) : undefined
  if (id && !previa) return json({ error: 'Esa reseña ya no existe.' }, 404)

  const sabor = texto(form.get('sabor'), 40)
  const r: Resena = {
    id: previa?.id ?? crypto.randomUUID().slice(0, 12),
    nombre: texto(form.get('nombre'), 80),
    instagram: texto(form.get('instagram'), 60).replace(/^@/, '').replace(/^https?:\/\/(www\.)?instagram\.com\//, '').replace(/[/?].*$/, '') || undefined,
    sabor: SABORES.includes(sabor) ? sabor : undefined,
    texto: texto(form.get('texto'), 700),
    audio: previa?.audio,
    foto: previa?.foto,
    visible: form.get('visible') === 'true',
  }
  if (!r.nombre || !r.texto) return json({ error: 'Pon al menos el nombre y el comentario.' }, 400)

  const audio = form.get('audio')
  if (audio instanceof File && audio.size) {
    if (!audio.type.startsWith('audio/') && !/\.(ogg|opus|mp3|m4a|aac|wav)$/i.test(audio.name)) return json({ error: 'El audio debe ser mp3, m4a, ogg u opus.' }, 400)
    if (audio.size > MAX_AUDIO) return json({ error: 'El audio pesa más de 4 MB.' }, 400)
    await borrarArchivo(r.audio)
    r.audio = (await subirArchivo(`resenas/${r.id}-audio-${Date.now()}.${ext(audio)}`, audio)).pathname
  } else if (form.get('quitarAudio') === 'true') {
    await borrarArchivo(r.audio)
    r.audio = undefined
  }

  const foto = form.get('foto')
  if (foto instanceof File && foto.size) {
    if (!foto.type.startsWith('image/')) return json({ error: 'La foto debe ser una imagen.' }, 400)
    if (foto.size > MAX_FOTO) return json({ error: 'La foto pesa más de 1 MB.' }, 400)
    await borrarArchivo(r.foto)
    r.foto = (await subirArchivo(`resenas/${r.id}-foto-${Date.now()}.${ext(foto)}`, foto)).pathname
  } else if (form.get('quitarFoto') === 'true') {
    await borrarArchivo(r.foto)
    r.foto = undefined
  }

  const nueva = previa ? lista.map((x) => (x.id === r.id ? r : x)) : [...lista, r]
  await guardarResenas(nueva)
  return json(nueva.map(publica))
}

export async function PUT(request: Request) {
  if (!(await esAdmin(request))) return json({ error: 'Inicia sesión.' }, 401)
  const { orden } = (await request.json().catch(() => ({}))) as { orden?: unknown }
  const lista = await leerResenas()
  if (!Array.isArray(orden)) return json({ error: 'Orden inválido.' }, 400)
  const pos = new Map(orden.map((id, i) => [String(id), i]))
  const nueva = [...lista].sort((a, b) => (pos.get(a.id) ?? 1e9) - (pos.get(b.id) ?? 1e9))
  await guardarResenas(nueva)
  return json(nueva.map(publica))
}

export async function DELETE(request: Request) {
  if (!(await esAdmin(request))) return json({ error: 'Inicia sesión.' }, 401)
  const id = new URL(request.url).searchParams.get('id')
  const lista = await leerResenas()
  const r = lista.find((x) => x.id === id)
  if (!r) return json({ error: 'Esa reseña ya no existe.' }, 404)
  await Promise.all([borrarArchivo(r.audio), borrarArchivo(r.foto)])
  const nueva = lista.filter((x) => x.id !== id)
  await guardarResenas(nueva)
  return json(nueva.map(publica))
}
