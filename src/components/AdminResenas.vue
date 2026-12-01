<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue'
import { FLAVORS, NEW_FLAVORS, type Resena } from '../data'

// Reseñas en /admin: Douglas sube el comentario, el audio (nota de voz) y la foto; elige cuáles se ven y en qué orden.
// En la home se ven las 3 primeras visibles y el resto con «Ver todas».
const emit = defineEmits<{ salir: [] }>()
const SABORES = [...FLAVORS, ...NEW_FLAVORS]

const lista = ref<Resena[]>([])
const cargando = ref(true)
const visibles = computed(() => lista.value.filter((r) => r.visible).length)

const vacio = () => ({ id: '', nombre: '', instagram: '', sabor: '', texto: '', visible: true })
const form = reactive(vacio())
const audio = ref<File | null>(null)
const foto = ref<Blob | null>(null)
const fotoUrl = ref('')
const audioUrl = ref('')
const quitarAudio = ref(false)
const quitarFoto = ref(false)
const abierto = ref(false)
const enviando = ref(false)
const error = ref('')
const borrar = ref('') // id pendiente de confirmar
const formEl = ref<HTMLElement>()

async function api(input: string, init?: RequestInit) {
  const res = await fetch(input, init)
  const data = await res.json().catch(() => ({}))
  if (res.status === 401) emit('salir')
  if (!res.ok) throw new Error(data.error || 'No se pudo guardar.')
  lista.value = data
}

onMounted(async () => {
  await api('/api/resenas').catch(() => {})
  cargando.value = false
})

function nueva() {
  Object.assign(form, vacio())
  reset()
  abierto.value = true
  queueMicrotask(() => formEl.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}

function editar(r: Resena) {
  Object.assign(form, { id: r.id ?? '', nombre: r.nombre, instagram: r.instagram ?? '', sabor: r.sabor ?? '', texto: r.texto, visible: !!r.visible })
  reset()
  fotoUrl.value = r.foto ?? ''
  audioUrl.value = r.audio ?? ''
  abierto.value = true
  queueMicrotask(() => formEl.value?.scrollIntoView({ behavior: 'smooth', block: 'start' }))
}

function reset() {
  audio.value = null
  foto.value = null
  fotoUrl.value = ''
  audioUrl.value = ''
  quitarAudio.value = false
  quitarFoto.value = false
  error.value = ''
}

function elegirAudio(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0]
  if (!f) return
  if (f.size > 4 * 1024 * 1024) {
    error.value = 'El audio pesa más de 4 MB. Mándalo como nota de voz o recórtalo.'
    return
  }
  audio.value = f
  audioUrl.value = URL.createObjectURL(f)
  quitarAudio.value = false
}

// La foto se achica en el navegador (400 px, JPEG) para que suba rápido y no pase el límite
async function elegirFoto(e: Event) {
  const f = (e.target as HTMLInputElement).files?.[0]
  if (!f) return
  const img = await createImageBitmap(f).catch(() => null)
  if (!img) {
    error.value = 'No pudimos leer esa imagen.'
    return
  }
  const lado = Math.min(400, img.width, img.height)
  const c = document.createElement('canvas')
  c.width = c.height = lado
  const s = Math.min(img.width, img.height)
  c.getContext('2d')!.drawImage(img, (img.width - s) / 2, (img.height - s) / 2, s, s, 0, 0, lado, lado)
  foto.value = await new Promise<Blob | null>((ok) => c.toBlob(ok, 'image/jpeg', 0.85))
  fotoUrl.value = foto.value ? URL.createObjectURL(foto.value) : ''
  quitarFoto.value = false
}

async function guardar() {
  error.value = ''
  enviando.value = true
  const fd = new FormData()
  for (const [k, v] of Object.entries(form)) fd.append(k, String(v))
  if (audio.value) fd.append('audio', audio.value, audio.value.name)
  if (foto.value) fd.append('foto', foto.value, 'foto.jpg')
  if (quitarAudio.value) fd.append('quitarAudio', 'true')
  if (quitarFoto.value) fd.append('quitarFoto', 'true')
  try {
    await api('/api/resenas', { method: 'POST', body: fd })
    abierto.value = false
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'No se pudo guardar.'
  }
  enviando.value = false
}

async function mover(i: number, d: number) {
  const ids = lista.value.map((r) => r.id)
  const j = i + d
  if (j < 0 || j >= ids.length) return
  ;[ids[i], ids[j]] = [ids[j], ids[i]]
  await api('/api/resenas', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ orden: ids }) }).catch(() => {})
}

async function alternar(r: Resena) {
  const fd = new FormData()
  for (const [k, v] of Object.entries({ id: r.id, nombre: r.nombre, instagram: r.instagram ?? '', sabor: r.sabor ?? '', texto: r.texto, visible: !r.visible }))
    fd.append(k, String(v))
  await api('/api/resenas', { method: 'POST', body: fd }).catch(() => {})
}

async function eliminar(r: Resena) {
  if (borrar.value !== r.id) {
    borrar.value = r.id ?? ''
    return
  }
  borrar.value = ''
  await api(`/api/resenas?id=${encodeURIComponent(r.id ?? '')}`, { method: 'DELETE' }).catch(() => {})
}

const nombreSabor = (id?: string) => SABORES.find((f) => f.id === id)?.name
</script>

<template>
  <section class="card" aria-labelledby="resenas-title">
    <header class="head">
      <div>
        <h2 id="resenas-title" class="display h2">Reseñas</h2>
        <p class="sub">
          {{ visibles }} visible{{ visibles === 1 ? '' : 's' }} en la página. Las 3 primeras salen en la portada; el resto en «Ver todas».
          <a class="link" href="/#resenas" target="_blank" rel="noopener">Ver en la página</a>
        </p>
      </div>
      <button class="btn btn--solid" type="button" @click="nueva">Nueva reseña</button>
    </header>

    <!-- Formulario -->
    <form v-if="abierto" ref="formEl" class="editor" @submit.prevent="guardar">
      <h3 class="editor__title">{{ form.id ? 'Editar reseña' : 'Nueva reseña' }}</h3>
      <div class="pair">
        <label>
          <span>Nombre</span>
          <input v-model="form.nombre" type="text" maxlength="80" required placeholder="Ej.: Andrés Pérez" />
        </label>
        <label>
          <span>Instagram (sin @)</span>
          <input v-model="form.instagram" type="text" maxlength="60" placeholder="usuario o link del perfil" autocapitalize="off" />
        </label>
      </div>
      <label>
        <span>Sabor favorito</span>
        <select v-model="form.sabor">
          <option value="">Sin sabor</option>
          <option v-for="f in SABORES" :key="f.id" :value="f.id">{{ f.name }}</option>
        </select>
      </label>
      <label>
        <span>Comentario</span>
        <textarea v-model="form.texto" rows="4" maxlength="700" required placeholder="Lo que dijo el cliente, por escrito."></textarea>
      </label>

      <div class="files">
        <div class="file">
          <span class="file__label">Audio (nota de voz de WhatsApp, mp3 o m4a · máx. 4 MB)</span>
          <audio v-if="audioUrl && !quitarAudio" :src="audioUrl" controls preload="metadata"></audio>
          <div class="file__row">
            <label class="btn btn--sm">
              {{ audioUrl ? 'Cambiar audio' : 'Subir audio' }}
              <input class="sr-only" type="file" accept="audio/*,.ogg,.opus,.m4a,.mp3" @change="elegirAudio" />
            </label>
            <button v-if="audioUrl && !quitarAudio" class="btn btn--sm btn--ghost" type="button" @click="(quitarAudio = true), (audio = null)">Quitar</button>
          </div>
        </div>

        <!-- Foto de perfil oculta hasta la próxima actualización (Douglas, 28 nov 2026) -->
        <div v-if="false" class="file">
          <span class="file__label">Foto de perfil (opcional)</span>
          <img v-if="fotoUrl && !quitarFoto" class="file__foto" :src="fotoUrl" alt="" width="72" height="72" />
          <div class="file__row">
            <label class="btn btn--sm">
              {{ fotoUrl ? 'Cambiar foto' : 'Subir foto' }}
              <input class="sr-only" type="file" accept="image/*" @change="elegirFoto" />
            </label>
            <button v-if="fotoUrl && !quitarFoto" class="btn btn--sm btn--ghost" type="button" @click="(quitarFoto = true), (foto = null)">Quitar</button>
          </div>
        </div>
      </div>

      <label class="check"><input v-model="form.visible" type="checkbox" /> Mostrar en la página</label>
      <p class="hint">Recuerda tener el permiso del cliente para publicar su nombre, su Instagram y su voz.</p>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <div class="editor__foot">
        <button class="btn btn--ghost" type="button" @click="abierto = false">Cancelar</button>
        <button class="btn btn--solid" type="submit" :disabled="enviando">{{ enviando ? 'Guardando…' : 'Guardar' }}</button>
      </div>
    </form>

    <!-- Lista -->
    <p v-if="cargando" class="sub">Cargando…</p>
    <p v-else-if="!lista.length" class="sub">Todavía no hay reseñas. Mientras no haya ninguna visible, la sección no aparece en la página.</p>
    <ol v-else class="items">
      <li v-for="(r, i) in lista" :key="r.id" class="item" :class="{ 'item--off': !r.visible }">
        <div class="item__order">
          <button type="button" :disabled="i === 0" :aria-label="`Subir la reseña de ${r.nombre}`" @click="mover(i, -1)">↑</button>
          <span>{{ i + 1 }}</span>
          <button type="button" :disabled="i === lista.length - 1" :aria-label="`Bajar la reseña de ${r.nombre}`" @click="mover(i, 1)">↓</button>
        </div>
        <img v-if="r.foto" class="item__foto" :src="r.foto" alt="" width="44" height="44" />
        <span v-else class="item__foto" aria-hidden="true">{{ r.nombre.charAt(0).toUpperCase() }}</span>
        <div class="item__body">
          <p class="item__name">
            <strong>{{ r.nombre }}</strong>
            <span v-if="r.instagram">@{{ r.instagram }}</span>
            <span v-if="r.sabor">· {{ nombreSabor(r.sabor) }}</span>
            <span v-if="r.audio">· con audio</span>
          </p>
          <p class="item__text">{{ r.texto }}</p>
        </div>
        <div class="item__actions">
          <button class="btn btn--sm" :class="{ 'btn--ghost': r.visible }" type="button" @click="alternar(r)">{{ r.visible ? 'Ocultar' : 'Mostrar' }}</button>
          <button class="btn btn--sm btn--ghost" type="button" @click="editar(r)">Editar</button>
          <button class="btn btn--sm btn--ghost btn--danger" type="button" @click="eliminar(r)">{{ borrar === r.id ? '¿Borrar? Toca otra vez' : 'Borrar' }}</button>
        </div>
      </li>
    </ol>
  </section>
</template>

<style scoped>
.card {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: clamp(20px, 4vw, 32px);
  border: 1px solid var(--cream-faint);
  border-radius: 20px;
  background: linear-gradient(180deg, rgba(244, 233, 216, 0.05), transparent);
}

.head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
}

.h2 {
  margin: 0 0 4px;
  font-size: 1.6rem;
}

.sub,
.hint {
  margin: 0;
  color: var(--cream-dim);
}

.hint {
  font-size: 0.8rem;
}

.link {
  color: var(--gold);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.btn--sm {
  min-height: 40px;
  padding: 0 16px;
  font-size: 0.68rem;
  letter-spacing: 0.16em;
  cursor: pointer;
}

.btn--ghost {
  border-color: var(--cream-faint);
}

.btn--danger:hover {
  background: #8a2a1d;
  border-color: #8a2a1d;
  color: var(--cream);
}

.btn:disabled {
  opacity: 0.6;
}

.editor {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 18px;
  border: 1px solid var(--gold);
  border-radius: 16px;
  scroll-margin-top: 80px;
}

.editor__title {
  margin: 0;
  font-size: 0.78rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: var(--gold);
}

.editor__foot {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
}

.pair {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
}

.pair label {
  flex: 1 1 220px;
}

label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 0.78rem;
  letter-spacing: 0.06em;
  color: var(--cream-dim);
}

input:not([type='checkbox']),
select,
textarea {
  min-height: 48px;
  padding: 0 14px;
  border: 1px solid var(--cream-faint);
  border-radius: 12px;
  background: rgba(244, 233, 216, 0.04);
  color: var(--cream);
  font: inherit;
  font-size: 1rem;
  letter-spacing: normal;
}

select {
  background: var(--wine-800);
}

textarea {
  padding: 12px 14px;
  resize: vertical;
}

input:focus-visible,
select:focus-visible,
textarea:focus-visible {
  outline: 2px solid var(--gold);
  outline-offset: 1px;
}

.check {
  flex-direction: row;
  align-items: center;
  gap: 8px;
  font-size: 0.9rem;
  color: var(--cream);
}

.files {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
}

.file {
  flex: 1 1 260px;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding: 14px;
  border: 1px dashed var(--cream-faint);
  border-radius: 12px;
}

.file__label {
  font-size: 0.78rem;
  color: var(--cream-dim);
}

.file audio {
  width: 100%;
}

.file__row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.file__row label {
  flex-direction: row;
  color: var(--cream);
}

.file__foto {
  width: 72px;
  height: 72px;
  border-radius: 50%;
  object-fit: cover;
}

.error {
  margin: 0;
  color: #f2a48f;
}

.items {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.item {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 14px;
  padding: 12px 14px;
  border: 1px solid var(--cream-faint);
  border-radius: 14px;
}

.item--off {
  opacity: 0.55;
}

.item__order {
  display: flex;
  flex-direction: column;
  align-items: center;
  font-size: 0.75rem;
  color: var(--cream-dim);
}

.item__order button {
  width: 32px;
  height: 28px;
  border: 0;
  background: none;
  color: var(--cream);
}

.item__order button:disabled {
  opacity: 0.25;
}

.item__foto {
  flex: none;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  object-fit: cover;
  background: var(--wine-600);
  font-family: var(--font-display);
}

.item__body {
  flex: 1 1 260px;
  min-width: 0;
}

.item__name,
.item__text {
  margin: 0;
}

.item__name {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 8px;
  font-size: 0.85rem;
  color: var(--cream-dim);
}

.item__name strong {
  color: var(--cream);
}

.item__text {
  display: -webkit-box;
  overflow: hidden;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  font-size: 0.92rem;
}

.item__actions {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}
</style>
