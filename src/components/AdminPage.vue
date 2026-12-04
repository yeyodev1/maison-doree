<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import AdminResenas from './AdminResenas.vue'
import { CAJA_EVENTO, FLAVORS } from '../data'

// /admin: panel de la tienda (pedidos, reseñas y precios). Credenciales en las variables ADMIN_EMAIL / ADMIN_PASSWORD de Vercel.
type Entrega = 'Por preparar' | 'Carta lista' | 'Enviado' | 'Entregado'
interface Pedido {
  id: string
  fecha: string
  estado: 'Pendiente' | 'Approved' | 'Canceled'
  total: number
  detalle: string
  cliente: { nombre?: string; telefono?: string; email?: string; direccion?: string; ciudad?: string }
  regalo?: { para: string; de: string; motivo: string; mensaje: string }
  factura?: { ruc: string; razon: string; email: string; direccion: string }
  acepto?: { version: string; fecha: string }
  entrega: Entrega
  guia?: string
  autorizacion?: string
  tarjeta?: string
}

// Al público solo se vende suelta la de 750 ml; 375 y 160 quedan guardadas pero ya no se muestran
const SIZES = [{ id: '750', ml: 'Botella de 750 ml' }] as const
const PAGO = {
  Approved: { label: 'Pagado', tono: 'ok' },
  Pendiente: { label: 'Sin pagar', tono: 'warn' },
  Canceled: { label: 'Cancelado', tono: 'muted' },
} as const
// Los valores guardados en la API no cambian ('Carta lista', 'Enviado'); aquí solo se nombran más claro
const ETAPAS: { v: Entrega; label: string; tono: string; accion: string }[] = [
  { v: 'Por preparar', label: 'Sin atender', tono: 'alert', accion: '' },
  { v: 'Carta lista', label: 'Preparado', tono: 'warn', accion: 'Marcar preparado' },
  { v: 'Enviado', label: 'Despachado', tono: 'info', accion: 'Marcar despachado' },
  { v: 'Entregado', label: 'Entregado', tono: 'ok', accion: 'Marcar entregado' },
]
const etapa = (v: Entrega) => ETAPAS.find((e) => e.v === v) ?? ETAPAS[0]
const idx = (v: Entrega) => ETAPAS.findIndex((e) => e.v === v)
const siguiente = (p: Pedido) => ETAPAS[idx(p.entrega) + 1]

const SECCIONES = [
  { id: 'pedidos', label: 'Pedidos' },
  { id: 'resenas', label: 'Reseñas' },
  { id: 'puntos', label: 'Puntos de venta' },
  { id: 'precios', label: 'Precios' },
  { id: 'usuarios', label: 'Usuarios' },
] as const
const seccion = ref<(typeof SECCIONES)[number]['id']>('pedidos')

const money = (n: number) => `$${n.toFixed(2).replace('.', ',')}`
const fecha = (iso: string) =>
  new Date(iso).toLocaleString('es-EC', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'America/Guayaquil' })
const rtf = new Intl.RelativeTimeFormat('es', { numeric: 'auto' })
function hace(iso: string) {
  const s = (Date.parse(iso) - Date.now()) / 1000
  const a = Math.abs(s)
  if (a < 3600) return rtf.format(Math.round(s / 60), 'minute')
  if (a < 86400) return rtf.format(Math.round(s / 3600), 'hour')
  return rtf.format(Math.round(s / 86400), 'day')
}
const horas = (iso: string) => (Date.now() - Date.parse(iso)) / 3600_000
const wa = (tel = '') => `https://wa.me/${tel.replace(/^\+/, '').replace(/^0/, '593')}`

// "2× Nuit de Cacao 750 ml, 1× Caja eventos 12 × Vanille Classique 750 ml · Regalo con carta" → líneas con foto
function items(p: Pedido) {
  return p.detalle
    .split(' · ')[0]
    .split(', ')
    .map((s) => {
      const m = /^(\d+)×\s*(.*)$/.exec(s)
      const texto = m?.[2] ?? s
      return { cant: m ? Number(m[1]) : 1, texto, flavor: FLAVORS.find((f) => texto.includes(f.name)) }
    })
}

const sesion = ref<boolean | null>(null)
const login = reactive({ email: '', password: '' })
const error = ref('')
const cargando = ref(false)

const precios = reactive<Record<string, number>>({})
const aviso = ref('')
const pedidos = ref<Pedido[]>([])

// Filtros de pedidos
type Filtro = 'atender' | 'preparados' | 'despachados' | 'entregados' | 'pagados' | 'sinpagar'
const filtro = ref<Filtro>('atender')
const buscar = ref('')
const soloRegalos = ref(false)
const pagados = computed(() => pedidos.value.filter((p) => p.estado === 'Approved'))
const en = (e: Entrega) => pagados.value.filter((p) => p.entrega === e)
const conteo = computed(() => ({
  atender: en('Por preparar').length,
  preparados: en('Carta lista').length,
  despachados: en('Enviado').length,
  entregados: en('Entregado').length,
  pagados: pagados.value.length,
  sinpagar: pedidos.value.length - pagados.value.length,
}))
const FILTROS: { id: Filtro; label: string; tono: string }[] = [
  { id: 'atender', label: 'Sin atender', tono: 'alert' },
  { id: 'preparados', label: 'Por despachar', tono: 'warn' },
  { id: 'despachados', label: 'Despachados', tono: 'info' },
  { id: 'entregados', label: 'Entregados', tono: 'ok' },
  { id: 'pagados', label: 'Todos los pagados', tono: 'muted' },
  { id: 'sinpagar', label: 'Sin pagar', tono: 'muted' },
]
const ETAPA_DE: Partial<Record<Filtro, Entrega>> = { atender: 'Por preparar', preparados: 'Carta lista', despachados: 'Enviado', entregados: 'Entregado' }
const vendido = computed(() => pagados.value.reduce((t, p) => t + p.total, 0))
const lista = computed(() => {
  const q = buscar.value.trim().toLowerCase()
  return pedidos.value.filter((p) => {
    if (filtro.value === 'sinpagar' ? p.estado === 'Approved' : p.estado !== 'Approved') return false
    const e = ETAPA_DE[filtro.value]
    if (e && p.entrega !== e) return false
    if (soloRegalos.value && !p.regalo) return false
    if (!q) return true
    const c = p.cliente
    return [c.nombre, c.telefono, c.email, c.ciudad, p.id, p.guia, p.detalle].some((v) => v?.toLowerCase().includes(q))
  })
})

async function cargar() {
  const res = await fetch('/api/admin')
  sesion.value = res.ok
  if (!res.ok) return
  pedidos.value = ((await res.json()) as Pedido[]).map((p) => ({ ...p, entrega: p.entrega ?? 'Por preparar' }))
  if (!conteo.value.atender) filtro.value = conteo.value.preparados ? 'preparados' : 'pagados'
  Object.assign(precios, await fetch('/api/precios').then((r) => r.json()))
  puntos.value = await fetch('/api/puntos').then((r) => r.json())
  const u = await fetch('/api/usuarios').then((r) => r.json())
  yo.value = u.yo
  usuarios.value = u.usuarios
}

async function entrar() {
  error.value = ''
  cargando.value = true
  const res = await fetch('/api/admin', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(login) })
  cargando.value = false
  if (!res.ok) {
    error.value = (await res.json().catch(() => ({}))).error || 'No pudimos entrar.'
    return
  }
  login.password = ''
  await cargar()
}

async function salir() {
  if (!(await confirmar({ titulo: '¿Salir del panel?', texto: 'Para volver a entrar necesitas el correo y la contraseña.', boton: 'Salir' }))) return
  await fetch('/api/admin', { method: 'DELETE' })
  sesion.value = false
}

async function guardarPrecios() {
  const resumen = SIZES.map((s) => `${s.ml}: ${money(Number(precios[s.id]) || 0)}`).join(' · ')
  if (!(await confirmar({ titulo: '¿Guardar los precios?', texto: `${resumen}. Se ven en la tienda al instante.`, boton: 'Guardar precios' }))) return
  aviso.value = ''
  cargando.value = true
  const res = await fetch('/api/precios', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(precios) })
  cargando.value = false
  const data = await res.json().catch(() => ({}))
  if (res.status === 401) sesion.value = false
  aviso.value = res.ok ? 'Precios guardados. Ya se ven en la tienda.' : data.error || 'No se pudo guardar.'
  anunciar(aviso.value)
}

// Puntos de venta: Douglas los agrega y elimina; la página pública los lee de /api/puntos
interface Punto {
  nombre: string
  ciudad: string
  mapa?: string
}
const puntos = ref<Punto[]>([])
const nuevo = reactive({ nombre: '', ciudad: '', mapa: '' })
const errorPunto = ref('')
const porCiudad = computed(() =>
  [...new Set(puntos.value.map((p) => p.ciudad))].map((ciudad) => ({
    ciudad,
    puntos: puntos.value.map((p, i) => ({ ...p, i })).filter((p) => p.ciudad === ciudad),
  })),
)
async function guardarPuntos(lista: Punto[], hecho: string) {
  errorPunto.value = ''
  cargando.value = true
  const res = await fetch('/api/puntos', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ puntos: lista }) })
  cargando.value = false
  const data = await res.json().catch(() => ({}))
  if (res.status === 401) sesion.value = false
  if (!res.ok) {
    errorPunto.value = data.error || 'No se pudo guardar.'
    anunciar(errorPunto.value)
    return false
  }
  puntos.value = data
  anunciar(hecho)
  return true
}
async function agregarPunto() {
  const nombre = nuevo.nombre.trim()
  // Reusa la ciudad ya escrita ("cuenca" → "Cuenca") para que quede en el mismo grupo
  const ciudad = puntos.value.find((p) => p.ciudad.toLowerCase() === nuevo.ciudad.trim().toLowerCase())?.ciudad ?? nuevo.ciudad.trim()
  const mapa = nuevo.mapa.trim()
  if (!nombre || !ciudad) return
  const nueva = !puntos.value.some((p) => p.ciudad === ciudad)
  if (!(await confirmar({ titulo: `¿Agregar «${nombre}»?`, texto: `Se agrega en ${ciudad}${nueva ? ' (ciudad nueva)' : ''}${mapa ? ' con su mapa' : ', sin link de mapa'}. Se ve en la página al instante.`, boton: 'Sí, agregar' }))) return
  // Va después del último punto de su ciudad, para que la lista quede agrupada
  const ultimo = puntos.value.map((p) => p.ciudad).lastIndexOf(ciudad)
  const lista = [...puntos.value]
  lista.splice(ultimo === -1 ? lista.length : ultimo + 1, 0, { nombre, ciudad, ...(mapa && { mapa }) })
  if (await guardarPuntos(lista, `${nombre} agregado en ${ciudad}`)) Object.assign(nuevo, { nombre: '', mapa: '' })
}
async function eliminarPunto(i: number) {
  const p = puntos.value[i]
  if (!(await confirmar({ titulo: `¿Eliminar «${p.nombre}»?`, texto: `${p.nombre} (${p.ciudad}) deja de verse en la página al instante.`, boton: 'Sí, eliminar' }))) return
  await guardarPuntos(puntos.value.filter((_, j) => j !== i), `${p.nombre} eliminado`)
}

// Usuarios del panel y cambio de contraseña (api/usuarios.ts)
interface UsuarioPanel {
  email: string
  nombre: string
  creado: string
}
const MIN_CLAVE = 8
const yo = ref<UsuarioPanel | null>(null)
const usuarios = ref<UsuarioPanel[]>([])
const cambio = reactive({ actual: '', nueva: '', repetir: '' })
const nuevoUsuario = reactive({ nombre: '', email: '', clave: '' })
const errorUsuarios = ref('')
async function apiUsuarios(method: string, body?: unknown, query = '') {
  errorUsuarios.value = ''
  cargando.value = true
  const res = await fetch(`/api/usuarios${query}`, { method, headers: { 'Content-Type': 'application/json' }, body: body ? JSON.stringify(body) : undefined })
  cargando.value = false
  const data = await res.json().catch(() => ({}))
  if (res.status === 401) sesion.value = false
  if (!res.ok) {
    errorUsuarios.value = data.error || 'No se pudo guardar.'
    anunciar(errorUsuarios.value)
    return null
  }
  if (data.usuarios) usuarios.value = data.usuarios
  return data
}
async function cambiarClave() {
  errorUsuarios.value = ''
  if (cambio.nueva !== cambio.repetir) {
    errorUsuarios.value = 'La contraseña nueva no coincide en los dos campos.'
    return
  }
  if (!(await confirmar({ titulo: '¿Cambiar tu contraseña?', texto: 'Desde ahora entras con la nueva. Se cierran tus sesiones abiertas en otros equipos.', boton: 'Sí, cambiar' }))) return
  if (await apiUsuarios('PATCH', { email: yo.value?.email, actual: cambio.actual, clave: cambio.nueva })) {
    Object.assign(cambio, { actual: '', nueva: '', repetir: '' })
    anunciar('Contraseña cambiada')
  }
}
async function agregarUsuario() {
  const { nombre, email } = nuevoUsuario
  if (!(await confirmar({ titulo: `¿Dar acceso a ${nombre.trim()}?`, texto: `Podrá entrar al panel con ${email.trim()} y ver pedidos, datos de clientes y cambiar todo lo del panel.`, boton: 'Sí, dar acceso' }))) return
  if (await apiUsuarios('POST', nuevoUsuario)) {
    Object.assign(nuevoUsuario, { nombre: '', email: '', clave: '' })
    anunciar(`${nombre.trim()} ya puede entrar`)
  }
}
async function restablecer(u: UsuarioPanel) {
  const ok = await confirmar({
    titulo: `Nueva contraseña para ${u.nombre}`,
    texto: `Escribe la contraseña nueva de ${u.email} (mínimo ${MIN_CLAVE} caracteres) y pásasela. Se cierran sus sesiones abiertas.`,
    boton: 'Guardar contraseña',
    campo: { label: 'Contraseña nueva', tipo: 'password', min: MIN_CLAVE },
  })
  const clave = dialogo.valor
  dialogo.valor = ''
  if (ok && (await apiUsuarios('PATCH', { email: u.email, clave }))) anunciar(`Contraseña de ${u.nombre} cambiada`)
}
async function eliminarUsuario(u: UsuarioPanel) {
  if (!(await confirmar({ titulo: `¿Quitar el acceso a ${u.nombre}?`, texto: `${u.email} ya no podrá entrar al panel. Si tiene una sesión abierta, se cierra.`, boton: 'Sí, quitar acceso' }))) return
  if (await apiUsuarios('DELETE', undefined, `?email=${encodeURIComponent(u.email)}`)) anunciar(`${u.nombre} ya no tiene acceso`)
}

// Avance de cada pedido: quien arma la caja y escribe la carta lo va marcando
const guardando = ref('')
async function mover(p: Pedido, destino: Entrega) {
  if (destino === p.entrega) return
  const e = etapa(destino)
  const atras = idx(destino) < idx(p.entrega)
  const quien = p.cliente.nombre || 'este cliente'
  const opciones: Confirmar = atras
    ? { titulo: `¿Regresar a «${e.label}»?`, texto: `El pedido de ${quien} vuelve a «${e.label}». Úsalo solo si lo marcaste por error.`, boton: `Regresar a ${e.label}` }
    : destino === 'Carta lista'
      ? { titulo: '¿Pedido preparado?', texto: `Confirma que el pedido de ${quien} está empacado en el papel kraft${p.regalo ? ' y con la carta escrita a mano' : ''}. Pasa a «Por despachar».`, boton: 'Sí, está preparado' }
      : destino === 'Enviado'
        ? { titulo: '¿Lo despachaste?', texto: `Escribe el número de guía de Servientrega del pedido de ${quien}. Así puedes avisarle por WhatsApp.`, boton: 'Sí, despachado', campo: { label: 'Guía Servientrega (opcional)', valor: p.guia ?? '', placeholder: 'N.º de guía' } }
        : destino === 'Entregado'
          ? { titulo: '¿Ya lo recibió?', texto: `Marca el pedido de ${quien} como entregado solo si Servientrega o el cliente lo confirmaron.`, boton: 'Sí, entregado' }
          : { titulo: '¿Marcar como sin atender?', texto: `El pedido de ${quien} vuelve al inicio.`, boton: 'Marcar sin atender' }
  if (!(await confirmar(opciones))) return
  const antes = { entrega: p.entrega, guia: p.guia }
  p.entrega = destino
  if (opciones.campo) p.guia = dialogo.valor.trim().slice(0, 40) || undefined
  guardando.value = p.id
  const res = await fetch('/api/admin', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: p.id, entrega: p.entrega, guia: p.guia ?? '' }),
  })
  guardando.value = ''
  if (res.status === 401) sesion.value = false
  if (!res.ok) {
    Object.assign(p, antes)
    anunciar('No se pudo guardar. Intenta de nuevo.')
    return
  }
  Object.assign(p, await res.json())
  anunciar(`Pedido de ${quien}: ${e.label}`)
}
const avisarCliente = (p: Pedido) =>
  `${wa(p.cliente.telefono)}?text=${encodeURIComponent(
    `Hola ${p.cliente.nombre ?? ''}, tu pedido de Maison Dorée ya va en camino por Servientrega${p.guia ? ` (guía ${p.guia})` : ''}. Llega en 24 a 72 horas. ¡Gracias!`,
  )}`

// Copiar: el botón cambia a "Copiado" y el aviso (role=status) lo anuncia
const copiado = ref('')
const toast = ref('')
let tCopia = 0
let tToast = 0
function anunciar(msg: string) {
  clearTimeout(tToast)
  toast.value = ''
  requestAnimationFrame(() => (toast.value = msg))
  tToast = window.setTimeout(() => (toast.value = ''), 2600)
}
async function copiar(texto: string, key: string, que: string) {
  try {
    await navigator.clipboard.writeText(texto)
    clearTimeout(tCopia)
    copiado.value = key
    tCopia = window.setTimeout(() => (copiado.value = ''), 1800)
    anunciar(`${que} copiado`)
  } catch {
    anunciar('No se pudo copiar')
  }
}
const envio = (p: Pedido) =>
  [p.cliente.nombre, p.cliente.telefono, [p.cliente.direccion, p.cliente.ciudad].filter(Boolean).join(', ')].filter(Boolean).join('\n')
const facturaTexto = (p: Pedido) =>
  p.factura ? `${p.factura.razon}\nCédula/RUC: ${p.factura.ruc}\n${p.factura.email}\n${p.factura.direccion}` : 'Consumidor final'
const cartaTexto = (p: Pedido) => (p.regalo ? `Para: ${p.regalo.para}\n\n${p.regalo.mensaje}\n\nDe: ${p.regalo.de}` : '')

// Detalle del pedido en un <dialog> modal (Esc, botón Cerrar o clic fuera)
const detalleEl = ref<HTMLDialogElement>()
const abiertoId = ref('')
const abierto = computed(() => pedidos.value.find((p) => p.id === abiertoId.value))
async function abrir(p: Pedido) {
  abiertoId.value = p.id
  await nextTick()
  detalleEl.value?.showModal()
}

// Confirmación reutilizable: devuelve true solo si se pulsó el botón de confirmar
interface Confirmar {
  titulo: string
  texto: string
  boton: string
  // Un campo opcional dentro del aviso (guía de Servientrega, contraseña nueva…)
  campo?: { label: string; valor?: string; placeholder?: string; tipo?: 'text' | 'password'; min?: number }
}
const confirmEl = ref<HTMLDialogElement>()
const dialogo = reactive({ titulo: '', texto: '', boton: '', campo: null as Confirmar['campo'] | null, valor: '' })
let resolver: ((ok: boolean) => void) | null = null
async function confirmar(o: Confirmar) {
  Object.assign(dialogo, { titulo: o.titulo, texto: o.texto, boton: o.boton, campo: o.campo ?? null, valor: o.campo?.valor ?? '' })
  await nextTick() // el campo de guía y el autofocus deben existir antes de showModal()
  confirmEl.value!.returnValue = ''
  confirmEl.value!.showModal()
  return new Promise<boolean>((r) => (resolver = r))
}
function alCerrarConfirm() {
  const ok = confirmEl.value!.returnValue === 'ok'
  confirmEl.value!.returnValue = ''
  resolver?.(ok)
  resolver = null
}

// Safari aún no tiene <dialog closedby="any">: cerrar al tocar fuera del recuadro
function cierreFuera(d: HTMLDialogElement) {
  if ('closedBy' in HTMLDialogElement.prototype) return
  const fuera = (e: PointerEvent) => {
    const r = d.getBoundingClientRect()
    return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom
  }
  let pulsoFuera = false
  d.addEventListener('pointerdown', (e) => (pulsoFuera = fuera(e)))
  d.addEventListener('pointerup', (e) => {
    if (pulsoFuera && fuera(e)) d.close()
  })
}

let robots: HTMLMetaElement | null = null
const prevTitle = document.title
onMounted(() => {
  document.title = 'Panel — Maison Dorée'
  robots = document.createElement('meta')
  robots.name = 'robots'
  robots.content = 'noindex, nofollow'
  document.head.appendChild(robots)
  if (detalleEl.value) cierreFuera(detalleEl.value)
  cargar()
})
onBeforeUnmount(() => {
  document.title = prevTitle
  robots?.remove()
})
</script>

<template>
  <div class="shell" :class="{ 'shell--login': !sesion }">
    <!-- Sidebar (arriba en celular) -->
    <aside v-if="sesion" class="side">
      <a class="side__brand" href="/" aria-label="Maison Dorée, ir a la tienda">
        <img src="/images/wordmark.png" alt="Maison Dorée" width="180" height="53" />
      </a>
      <nav class="side__nav" aria-label="Secciones del panel">
        <button
          v-for="s in SECCIONES"
          :key="s.id"
          type="button"
          class="side__link"
          :aria-current="seccion === s.id ? 'page' : undefined"
          @click="seccion = s.id"
        >
          <svg v-if="s.id === 'pedidos'" aria-hidden="true" viewBox="0 0 24 24"><path d="M3 7l9-4 9 4-9 4-9-4zm0 0v10l9 4 9-4V7M12 11v10" /></svg>
          <svg v-else-if="s.id === 'resenas'" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" /></svg>
          <svg v-else-if="s.id === 'puntos'" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z" /><circle cx="12" cy="9.5" r="2.5" /></svg>
          <svg v-else-if="s.id === 'precios'" aria-hidden="true" viewBox="0 0 24 24"><path d="M3 12V4h8l10 10-8 8L3 12z" /><circle cx="7.5" cy="8.5" r="1.5" /></svg>
          <svg v-else aria-hidden="true" viewBox="0 0 24 24"><circle cx="9" cy="8" r="3.5" /><path d="M2.5 20c.8-3.6 3.4-5.5 6.5-5.5s5.7 1.9 6.5 5.5M16 4.8a3.5 3.5 0 0 1 0 6.4M18.5 14.8c1.6.8 2.6 2.6 3 5.2" /></svg>
          <span>{{ s.label }}</span>
          <span v-if="s.id === 'pedidos' && conteo.atender" class="side__count">
            {{ conteo.atender }}<span class="sr"> sin atender</span>
          </span>
        </button>
      </nav>
      <div class="side__foot">
        <p v-if="yo" class="side__me">Sesión de <strong>{{ yo.nombre }}</strong></p>
        <a class="side__small" href="/" target="_blank" rel="noopener">Ver la tienda ↗</a>
        <button type="button" class="side__small side__out" @click="salir">Salir</button>
      </div>
    </aside>

    <main class="main">
      <p v-if="sesion === null" class="sub">Cargando…</p>

      <!-- Login -->
      <form v-else-if="!sesion" class="card login" @submit.prevent="entrar">
        <img src="/images/wordmark.png" alt="Maison Dorée" width="180" height="53" class="login__logo" />
        <h1 class="display login__title">Panel</h1>
        <label class="field">
          <span>Correo</span>
          <input v-model="login.email" type="email" autocomplete="username" required />
        </label>
        <label class="field">
          <span>Contraseña</span>
          <input v-model="login.password" type="password" autocomplete="current-password" required />
        </label>
        <p v-if="error" class="error" role="alert">{{ error }}</p>
        <button class="btn btn--solid" type="submit" :disabled="cargando">{{ cargando ? 'Entrando…' : 'Entrar' }}</button>
      </form>

      <template v-else>
        <!-- Pedidos -->
        <section v-if="seccion === 'pedidos'" class="stack" aria-labelledby="pedidos-title">
          <header class="head">
            <div>
              <h1 id="pedidos-title" class="display h1">Pedidos</h1>
              <p class="sub">Vendido con tarjeta: <strong>{{ money(vendido) }}</strong> en {{ conteo.pagados }} pedido{{ conteo.pagados === 1 ? '' : 's' }}</p>
            </div>
            <button type="button" class="ghost" @click="cargar">Actualizar</button>
          </header>

          <!-- Resumen: cada recuadro filtra la lista -->
          <ul class="kpis" role="list">
            <li v-for="f in FILTROS.slice(0, 4)" :key="f.id">
              <button type="button" class="kpi" :class="`t-${f.tono}`" :aria-pressed="filtro === f.id" @click="filtro = f.id">
                <span class="kpi__n">{{ conteo[f.id] }}</span>
                <span class="kpi__l">{{ f.label }}</span>
              </button>
            </li>
          </ul>

          <div class="toolbar">
            <div class="chips" role="group" aria-label="Filtrar pedidos">
              <button
                v-for="f in FILTROS"
                :key="f.id"
                type="button"
                class="chip"
                :class="`t-${f.tono}`"
                :aria-pressed="filtro === f.id"
                @click="filtro = f.id"
              >
                {{ f.label }} <span class="chip__n">{{ conteo[f.id] }}</span>
              </button>
            </div>
            <div class="toolbar__row">
              <label class="search">
                <span class="sr">Buscar pedido</span>
                <input v-model="buscar" type="search" placeholder="Buscar por nombre, teléfono, guía…" />
              </label>
              <label class="check"><input v-model="soloRegalos" type="checkbox" /> Solo regalos</label>
            </div>
          </div>

          <p v-if="!lista.length" class="empty">
            {{ buscar ? 'Ningún pedido coincide con la búsqueda.' : filtro === 'atender' ? 'Todo al día: no hay pedidos sin atender.' : 'No hay pedidos aquí.' }}
          </p>

          <ul v-else class="orders" role="list">
            <li v-for="p in lista" :key="p.id" class="order" :class="p.estado === 'Approved' ? `t-${etapa(p.entrega).tono}` : 't-muted'">
              <button type="button" class="order__open" @click="abrir(p)">
                <span class="order__pics" aria-hidden="true">
                  <img v-for="(it, i) in items(p).slice(0, 3)" :key="i" :src="it.flavor?.mini ?? '/images/wordmark.png'" alt="" width="40" height="56" loading="lazy" />
                </span>
                <span class="order__main">
                  <span class="order__name">{{ p.cliente.nombre || 'Sin nombre' }}</span>
                  <span class="order__items">{{ items(p).map((i) => `${i.cant}× ${i.texto}`).join(' · ') }}</span>
                  <span class="order__when">
                    {{ fecha(p.fecha) }} · {{ hace(p.fecha) }}
                    <strong v-if="p.estado === 'Approved' && p.entrega === 'Por preparar' && horas(p.fecha) > 24" class="late">Esperando más de 24 h</strong>
                  </span>
                </span>
                <span class="order__side">
                  <strong class="order__total">{{ money(p.total) }}</strong>
                  <span class="badges">
                    <span v-if="p.estado !== 'Approved'" class="badge" :class="`t-${PAGO[p.estado].tono}`">{{ PAGO[p.estado].label }}</span>
                    <span v-else class="badge" :class="`t-${etapa(p.entrega).tono}`">{{ etapa(p.entrega).label }}</span>
                    <span v-if="p.regalo" class="badge t-gold">Regalo</span>
                  </span>
                </span>
                <span class="sr">Ver pedido completo</span>
              </button>

              <div v-if="p.estado === 'Approved'" class="order__actions">
                <a v-if="p.cliente.telefono" class="ghost ghost--sm" :href="wa(p.cliente.telefono)" target="_blank" rel="noopener">WhatsApp</a>
                <button type="button" class="ghost ghost--sm" @click="copiar(envio(p), `envio-${p.id}`, 'Datos de envío')">
                  {{ copiado === `envio-${p.id}` ? '✓ Copiado' : 'Copiar envío' }}
                </button>
                <a v-if="p.cliente.telefono && p.entrega === 'Enviado'" class="ghost ghost--sm" :href="avisarCliente(p)" target="_blank" rel="noopener">Avisar que va en camino</a>
                <button v-if="siguiente(p)" type="button" class="primary" :disabled="guardando === p.id" @click="mover(p, siguiente(p)!.v)">
                  {{ guardando === p.id ? 'Guardando…' : siguiente(p)!.accion }}
                </button>
              </div>
              <p v-else class="order__note">{{ p.estado === 'Pendiente' ? 'Pago no completado: no despachar.' : 'Pago cancelado: no despachar.' }}</p>
            </li>
          </ul>
        </section>

        <!-- Reseñas -->
        <AdminResenas v-if="seccion === 'resenas'" @salir="sesion = false" />

        <!-- Puntos de venta -->
        <section v-if="seccion === 'puntos'" class="stack" aria-labelledby="puntos-title">
          <header>
            <h1 id="puntos-title" class="display h1">Puntos de venta</h1>
            <p class="sub">Salen en «Dónde encontrarnos», agrupados por ciudad: {{ puntos.length }} punto{{ puntos.length === 1 ? '' : 's' }} en {{ porCiudad.length }} ciudad{{ porCiudad.length === 1 ? '' : 'es' }}.</p>
          </header>

          <form class="card" @submit.prevent="agregarPunto">
            <h2 class="box__t">Agregar un punto de venta</h2>
            <div class="prices">
              <label class="field">
                <span>Nombre del local</span>
                <input v-model="nuevo.nombre" type="text" maxlength="60" placeholder="Ej.: Hornito Rosa" required />
              </label>
              <label class="field">
                <span>Ciudad</span>
                <input v-model="nuevo.ciudad" type="text" maxlength="40" list="ciudades-dl" placeholder="Ej.: Cuenca" autocomplete="off" required />
                <datalist id="ciudades-dl">
                  <option v-for="c in porCiudad" :key="c.ciudad" :value="c.ciudad" />
                </datalist>
              </label>
              <label class="field field--wide">
                <span>Link de Google Maps</span>
                <input v-model="nuevo.mapa" type="url" maxlength="300" placeholder="https://maps.app.goo.gl/…" inputmode="url" />
                <small class="hint">En Google Maps busca el local → Compartir → Copiar vínculo, y pégalo aquí.</small>
              </label>
            </div>
            <p v-if="errorPunto" class="error" role="alert">{{ errorPunto }}</p>
            <div class="card__foot">
              <p class="sub">Si la ciudad ya existe, el punto se suma a ese grupo.</p>
              <button class="primary primary--lg" type="submit" :disabled="cargando">Agregar punto</button>
            </div>
          </form>

          <p v-if="!puntos.length" class="empty">No hay puntos de venta. La sección queda vacía en la página.</p>
          <ul v-else class="cities" role="list">
            <li v-for="c in porCiudad" :key="c.ciudad" class="box">
              <h2 class="box__t">{{ c.ciudad }} <span class="chip__n">{{ c.puntos.length }}</span></h2>
              <ul class="places" role="list">
                <li v-for="p in c.puntos" :key="p.i" class="place">
                  <span class="place__name">{{ p.nombre }}</span>
                  <a v-if="p.mapa" class="ghost ghost--sm" :href="p.mapa" target="_blank" rel="noopener">Ver mapa ↗<span class="sr"> de {{ p.nombre }}</span></a>
                  <span v-else class="place__nomap">Sin mapa</span>
                  <button type="button" class="ghost ghost--sm ghost--danger" :disabled="cargando" @click="eliminarPunto(p.i)">
                    Eliminar<span class="sr"> {{ p.nombre }}</span>
                  </button>
                </li>
              </ul>
            </li>
          </ul>
        </section>

        <!-- Precios -->
        <form v-if="seccion === 'precios'" class="card" @submit.prevent="guardarPrecios">
          <header>
            <h1 class="display h1">Precios</h1>
            <p class="sub">Precio de venta al público (PVP) con IVA incluido. Es el mismo para todos los sabores.</p>
          </header>
          <div class="prices">
            <label v-for="s in SIZES" :key="s.id" class="field">
              <span>{{ s.ml }}</span>
              <input v-model.number="precios[s.id]" type="number" inputmode="decimal" min="1" max="1000" step="0.01" required />
            </label>
          </div>
          <p class="infobox">
            <strong>Cajas para eventos: {{ money(CAJA_EVENTO.precio) }} con envío incluido</strong> ({{ CAJA_EVENTO.botellas['750'] }} × 750 ml,
            {{ CAJA_EVENTO.botellas['375'] }} × 375 ml o {{ CAJA_EVENTO.botellas['160'] }} × 160 ml, ahorras {{ money(CAJA_EVENTO.ahorro) }}). Es un precio fijo: si quieres cambiarlo, escríbenos.
          </p>
          <div class="card__foot">
            <p class="sub" aria-live="polite">{{ aviso }}</p>
            <button class="btn btn--solid" type="submit" :disabled="cargando">Guardar precios</button>
          </div>
        </form>

        <!-- Usuarios -->
        <section v-if="seccion === 'usuarios'" class="stack" aria-labelledby="usuarios-title">
          <header>
            <h1 id="usuarios-title" class="display h1">Usuarios</h1>
            <p class="sub">Quiénes pueden entrar al panel. Todos pueden ver los pedidos y cambiar todo.</p>
          </header>
          <p v-if="errorUsuarios" class="error" role="alert">{{ errorUsuarios }}</p>

          <form class="card" @submit.prevent="cambiarClave">
            <h2 class="box__t">Cambiar mi contraseña</h2>
            <input type="email" :value="yo?.email" autocomplete="username" hidden readonly />
            <div class="prices">
              <label class="field">
                <span>Contraseña actual</span>
                <input v-model="cambio.actual" type="password" autocomplete="current-password" required />
              </label>
              <label class="field">
                <span>Contraseña nueva (mínimo {{ MIN_CLAVE }})</span>
                <input v-model="cambio.nueva" type="password" autocomplete="new-password" :minlength="MIN_CLAVE" maxlength="100" required />
              </label>
              <label class="field">
                <span>Repite la nueva</span>
                <input v-model="cambio.repetir" type="password" autocomplete="new-password" :minlength="MIN_CLAVE" maxlength="100" required />
              </label>
            </div>
            <div class="card__foot">
              <p class="sub">Entras con <strong>{{ yo?.email }}</strong>.</p>
              <button class="primary primary--lg" type="submit" :disabled="cargando">Cambiar contraseña</button>
            </div>
          </form>

          <section class="card" aria-labelledby="lista-usuarios">
            <h2 id="lista-usuarios" class="box__t">Con acceso al panel <span class="chip__n">{{ usuarios.length }}</span></h2>
            <ul class="places" role="list">
              <li v-for="u in usuarios" :key="u.email" class="place">
                <span class="user">
                  <strong>{{ u.nombre }}</strong><span v-if="u.email === yo?.email" class="badge t-ok">Tú</span>
                  <span class="user__mail">{{ u.email }}</span>
                </span>
                <template v-if="u.email !== yo?.email">
                  <button type="button" class="ghost ghost--sm" :disabled="cargando" @click="restablecer(u)">Nueva contraseña<span class="sr"> para {{ u.nombre }}</span></button>
                  <button type="button" class="ghost ghost--sm ghost--danger" :disabled="cargando" @click="eliminarUsuario(u)">Quitar acceso<span class="sr"> a {{ u.nombre }}</span></button>
                </template>
              </li>
            </ul>
          </section>

          <form class="card" @submit.prevent="agregarUsuario">
            <h2 class="box__t">Agregar un usuario</h2>
            <div class="prices">
              <label class="field">
                <span>Nombre</span>
                <input v-model="nuevoUsuario.nombre" type="text" maxlength="60" placeholder="Ej.: Douglas" autocomplete="off" required />
              </label>
              <label class="field">
                <span>Correo</span>
                <input v-model="nuevoUsuario.email" type="email" maxlength="120" placeholder="nombre@correo.com" autocomplete="off" required />
              </label>
              <label class="field">
                <span>Contraseña (mínimo {{ MIN_CLAVE }})</span>
                <input v-model="nuevoUsuario.clave" type="password" autocomplete="new-password" :minlength="MIN_CLAVE" maxlength="100" required />
              </label>
            </div>
            <div class="card__foot">
              <p class="sub">Pásale el correo y la contraseña; luego puede cambiarla desde aquí.</p>
              <button class="primary primary--lg" type="submit" :disabled="cargando">Agregar usuario</button>
            </div>
          </form>
        </section>
      </template>
    </main>

    <!-- Detalle del pedido -->
    <dialog ref="detalleEl" class="modal modal--wide" v-bind="{ closedby: 'any' }" aria-labelledby="det-title" @close="abiertoId = ''">
      <template v-if="abierto">
        <header class="modal__head">
          <div>
            <p class="eyebrow">Pedido · {{ fecha(abierto.fecha) }}</p>
            <h1 id="det-title" class="display modal__title">{{ abierto.cliente.nombre || 'Sin nombre' }}</h1>
            <p class="badges">
              <span class="badge" :class="`t-${PAGO[abierto.estado].tono}`">{{ PAGO[abierto.estado].label }}</span>
              <span v-if="abierto.estado === 'Approved'" class="badge" :class="`t-${etapa(abierto.entrega).tono}`">{{ etapa(abierto.entrega).label }}</span>
              <span v-if="abierto.regalo" class="badge t-gold">Regalo con carta</span>
            </p>
          </div>
          <form method="dialog"><button class="x" aria-label="Cerrar">✕</button></form>
        </header>

        <!-- Avance: atendido → despachado → entregado -->
        <ol v-if="abierto.estado === 'Approved'" class="steps" aria-label="Avance del pedido">
          <li v-for="(e, i) in ETAPAS" :key="e.v" :class="{ done: i <= idx(abierto.entrega), now: i === idx(abierto.entrega) }">
            <button type="button" :aria-current="i === idx(abierto.entrega) ? 'step' : undefined" :disabled="guardando === abierto.id" @click="mover(abierto, e.v)">
              <span class="steps__dot" aria-hidden="true">{{ i < idx(abierto.entrega) ? '✓' : i + 1 }}</span>
              {{ e.label }}
            </button>
          </li>
        </ol>
        <p v-else class="warnbox">{{ abierto.estado === 'Pendiente' ? 'El cliente no terminó de pagar. No despaches este pedido.' : 'El pago fue cancelado. No despaches este pedido.' }}</p>

        <div class="modal__body">
          <section class="box">
            <h2 class="box__t">Productos</h2>
            <ul class="items" role="list">
              <li v-for="(it, i) in items(abierto)" :key="i">
                <img :src="it.flavor?.bottle ?? '/images/wordmark.png'" alt="" width="56" height="80" />
                <span><strong>{{ it.cant }}×</strong> {{ it.texto }}</span>
              </li>
            </ul>
            <p class="total">Total <strong>{{ money(abierto.total) }}</strong> <span class="sub">IVA incluido · envío gratis</span></p>
          </section>

          <section class="box">
            <div class="box__head">
              <h2 class="box__t">Envío</h2>
              <button type="button" class="copy copy--main" @click="copiar(envio(abierto), 'd-envio', 'Datos de envío')">{{ copiado === 'd-envio' ? '✓ Copiado' : 'Copiar todo' }}</button>
            </div>
            <dl class="data">
              <template v-for="[k, v, n] in ([['Nombre', abierto.cliente.nombre, 'Nombre'], ['Teléfono', abierto.cliente.telefono, 'Teléfono'], ['Dirección', [abierto.cliente.direccion, abierto.cliente.ciudad].filter(Boolean).join(', '), 'Dirección'], ['Correo', abierto.cliente.email, 'Correo']] as const)" :key="k">
                <div v-if="v" class="data__row">
                  <dt>{{ k }}</dt>
                  <dd>{{ v }}</dd>
                  <button type="button" class="copy" @click="copiar(v, `d-${k}`, n)">{{ copiado === `d-${k}` ? '✓' : 'Copiar' }}<span class="sr"> {{ k.toLowerCase() }}</span></button>
                </div>
              </template>
            </dl>
            <div class="row">
              <a v-if="abierto.cliente.telefono" class="ghost ghost--sm" :href="wa(abierto.cliente.telefono)" target="_blank" rel="noopener">Escribir por WhatsApp</a>
              <a v-if="abierto.cliente.telefono && abierto.entrega === 'Enviado'" class="ghost ghost--sm" :href="avisarCliente(abierto)" target="_blank" rel="noopener">Avisar que va en camino</a>
            </div>
            <div v-if="abierto.guia" class="data__row data__row--guia">
              <dt>Guía Servientrega</dt>
              <dd>{{ abierto.guia }}</dd>
              <button type="button" class="copy" @click="copiar(abierto.guia, 'd-guia', 'Guía')">{{ copiado === 'd-guia' ? '✓' : 'Copiar' }}<span class="sr"> guía</span></button>
            </div>
          </section>

          <section v-if="abierto.regalo" class="box box--gift">
            <div class="box__head">
              <h2 class="box__t">Carta escrita a mano</h2>
              <button type="button" class="copy copy--main" @click="copiar(cartaTexto(abierto), 'd-carta', 'Carta')">{{ copiado === 'd-carta' ? '✓ Copiado' : 'Copiar carta' }}</button>
            </div>
            <p><span class="sub">Para:</span> <strong>{{ abierto.regalo.para }}</strong></p>
            <blockquote class="letter">{{ abierto.regalo.mensaje }}</blockquote>
            <p><span class="sub">De:</span> <strong>{{ abierto.regalo.de }}</strong></p>
          </section>

          <section class="box">
            <div class="box__head">
              <h2 class="box__t">Factura</h2>
              <button v-if="abierto.factura" type="button" class="copy copy--main" @click="copiar(facturaTexto(abierto), 'd-fact', 'Datos de factura')">{{ copiado === 'd-fact' ? '✓ Copiado' : 'Copiar todo' }}</button>
            </div>
            <dl v-if="abierto.factura" class="data">
              <template v-for="[k, v] in ([['Cédula / RUC', abierto.factura.ruc], ['Nombre o razón social', abierto.factura.razon], ['Correo', abierto.factura.email], ['Dirección', abierto.factura.direccion]] as const)" :key="k">
                <div class="data__row">
                  <dt>{{ k }}</dt>
                  <dd>{{ v }}</dd>
                  <button type="button" class="copy" @click="copiar(v, `f-${k}`, k)">{{ copiado === `f-${k}` ? '✓' : 'Copiar' }}<span class="sr"> {{ k.toLowerCase() }}</span></button>
                </div>
              </template>
            </dl>
            <p v-else>Consumidor final</p>
          </section>

          <section class="box box--meta">
            <h2 class="box__t">Pago</h2>
            <dl class="data">
              <div class="data__row">
                <dt>N.º de pedido</dt>
                <dd class="mono">{{ abierto.id }}</dd>
                <button type="button" class="copy" @click="copiar(abierto.id, 'd-id', 'Número de pedido')">{{ copiado === 'd-id' ? '✓' : 'Copiar' }}<span class="sr"> número de pedido</span></button>
              </div>
              <div v-if="abierto.autorizacion" class="data__row">
                <dt>Autorización</dt>
                <dd>{{ abierto.autorizacion }}<template v-if="abierto.tarjeta"> · {{ abierto.tarjeta }}</template></dd>
              </div>
              <div v-if="abierto.acepto" class="data__row">
                <dt>Términos</dt>
                <dd>Aceptó la versión {{ abierto.acepto.version }} el {{ fecha(abierto.acepto.fecha) }}</dd>
              </div>
            </dl>
          </section>
        </div>

        <footer v-if="abierto.estado === 'Approved' && siguiente(abierto)" class="modal__foot">
          <button type="button" class="primary primary--lg" :disabled="guardando === abierto.id" @click="mover(abierto, siguiente(abierto)!.v)">
            {{ siguiente(abierto)!.accion }}
          </button>
        </footer>
      </template>
    </dialog>

    <!-- Confirmación -->
    <dialog ref="confirmEl" class="modal modal--confirm" aria-labelledby="conf-title" aria-describedby="conf-text" @close="alCerrarConfirm">
      <form method="dialog" class="confirm">
        <h1 id="conf-title" class="display modal__title">{{ dialogo.titulo }}</h1>
        <p id="conf-text" class="sub">{{ dialogo.texto }}</p>
        <label v-if="dialogo.campo" class="field">
          <span>{{ dialogo.campo.label }}</span>
          <input
            v-model="dialogo.valor"
            :type="dialogo.campo.tipo ?? 'text'"
            maxlength="100"
            :minlength="dialogo.campo.min"
            :required="!!dialogo.campo.min"
            :placeholder="dialogo.campo.placeholder"
            :autocomplete="dialogo.campo.tipo === 'password' ? 'new-password' : 'off'"
            autofocus
          />
        </label>
        <div class="confirm__btns">
          <button type="button" class="ghost" :autofocus="!dialogo.campo" @click="confirmEl?.close('')">Cancelar</button>
          <button class="primary" value="ok">{{ dialogo.boton }}</button>
        </div>
      </form>
    </dialog>

    <p class="toast" :class="{ 'toast--on': toast }" role="status">{{ toast }}</p>
  </div>
</template>

<style scoped>
.shell {
  --ok: #93d89a;
  --ok-bg: rgba(90, 170, 95, 0.16);
  --warn: #f2c86f;
  --warn-bg: rgba(214, 168, 70, 0.16);
  --alert: #f6a58e;
  --alert-bg: rgba(226, 105, 80, 0.2);
  --info: #a9c8f6;
  --info-bg: rgba(90, 140, 220, 0.2);
  --muted: var(--cream-dim);
  --muted-bg: rgba(244, 233, 216, 0.06);
  --line: var(--cream-faint);
  --panel: rgba(244, 233, 216, 0.035);
  --radius: 16px;

  display: flex;
  min-height: 100dvh;
  background: var(--wine-900);
}

.t-ok { --tone: var(--ok); --tone-bg: var(--ok-bg); }
.t-warn { --tone: var(--warn); --tone-bg: var(--warn-bg); }
.t-alert { --tone: var(--alert); --tone-bg: var(--alert-bg); }
.t-info { --tone: var(--info); --tone-bg: var(--info-bg); }
.t-muted { --tone: var(--muted); --tone-bg: var(--muted-bg); }
.t-gold { --tone: var(--gold); --tone-bg: rgba(201, 162, 74, 0.14); }

.sr {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

/* Sidebar */
.side {
  position: sticky;
  top: 0;
  display: flex;
  flex-direction: column;
  gap: 28px;
  flex: 0 0 248px;
  height: 100dvh;
  padding: 28px 18px;
  border-right: 1px solid var(--line);
  background: var(--wine-950);
}

.side__brand img {
  width: 150px;
  height: auto;
  margin-inline: 8px;
}

.side__nav {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.side__link {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 46px;
  padding: 0 14px;
  border: 0;
  border-radius: 12px;
  background: transparent;
  color: var(--cream-dim);
  font: inherit;
  font-size: 0.95rem;
  text-align: start;
  cursor: pointer;
}

.side__link svg {
  flex: none;
  width: 20px;
  height: 20px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.6;
  stroke-linejoin: round;
}

.side__link:hover {
  background: var(--panel);
  color: var(--cream);
}

.side__link[aria-current='page'] {
  background: var(--cream);
  color: var(--wine-800);
  font-weight: 600;
}

.side__count {
  margin-left: auto;
  min-width: 24px;
  padding: 1px 8px;
  border-radius: 999px;
  background: var(--alert);
  color: var(--wine-900);
  font-size: 0.78rem;
  font-weight: 700;
  text-align: center;
}

.side__foot {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: auto;
}

.side__small {
  padding: 10px 14px;
  border: 0;
  border-radius: 10px;
  background: transparent;
  color: var(--cream-dim);
  font: inherit;
  font-size: 0.85rem;
  text-align: start;
  cursor: pointer;
}

.side__small:hover {
  background: var(--panel);
  color: var(--cream);
}

.main {
  flex: 1;
  min-width: 0;
  padding: clamp(20px, 4vw, 44px);
  padding-bottom: 96px;
}

.shell--login .main {
  display: flex;
  align-items: center;
  justify-content: center;
}

@media (max-width: 860px) {
  .shell {
    flex-direction: column;
  }

  .side {
    z-index: 10;
    flex: none;
    flex-direction: row;
    flex-wrap: wrap;
    align-items: center;
    gap: 8px 12px;
    height: auto;
    padding: 12px 14px;
    border-right: 0;
    border-bottom: 1px solid var(--line);
  }

  .side__brand img {
    width: 110px;
    margin: 0;
  }

  .side__foot {
    flex-direction: row;
    margin: 0 0 0 auto;
  }

  .side__foot a,
  .side__me {
    display: none;
  }

  .side__nav {
    order: 3;
    flex-direction: row;
    width: 100%;
    overflow-x: auto;
  }

  .side__link {
    flex: 1 1 0;
    justify-content: center;
    gap: 6px;
    min-height: 42px;
    padding: 0 8px;
    font-size: 0.86rem;
  }

  .side__link {
    flex: 1 0 auto;
  }

  .side__link svg {
    display: none;
  }

  .side__count {
    margin-left: 0;
  }
}

/* Comunes */
.stack {
  display: flex;
  flex-direction: column;
  gap: 18px;
  max-width: 1080px;
}

.head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 12px;
}

.h1 {
  font-size: clamp(2rem, 4vw, 2.6rem);
  margin-bottom: 6px;
}

.sub {
  margin: 0;
  color: var(--cream-dim);
}

.sub strong {
  color: var(--cream);
}

.card {
  display: flex;
  flex-direction: column;
  gap: 18px;
  max-width: 1080px;
  padding: clamp(20px, 4vw, 32px);
  border: 1px solid var(--line);
  border-radius: 20px;
  background: var(--panel);
}

.card__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.field {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 0.82rem;
  color: var(--cream-dim);
}

input:not([type='checkbox']) {
  min-height: 48px;
  padding: 0 14px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: rgba(244, 233, 216, 0.05);
  color: var(--cream);
  font: inherit;
  font-size: 1rem;
}

input:focus-visible,
button:focus-visible,
a:focus-visible {
  outline: 2px solid var(--gold);
  outline-offset: 2px;
}

.btn:disabled,
button:disabled {
  opacity: 0.55;
  cursor: default;
}

.error {
  margin: 0;
  color: var(--alert);
}

.ghost,
.primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  padding: 0 18px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: transparent;
  color: var(--cream);
  font: inherit;
  font-size: 0.88rem;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
}

.ghost:hover {
  border-color: var(--cream-dim);
  background: var(--panel);
}

.ghost--sm {
  min-height: 38px;
  padding: 0 14px;
  font-size: 0.82rem;
}

.primary {
  border-color: var(--cream);
  background: var(--cream);
  color: var(--wine-800);
  font-weight: 600;
}

.primary:hover:not(:disabled) {
  background: #fff8ec;
}

.primary--lg {
  min-height: 52px;
  padding: 0 28px;
  font-size: 0.95rem;
}

.check {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  font-size: 0.9rem;
  color: var(--cream-dim);
}

/* Login */
.login {
  width: 100%;
  max-width: 400px;
}

.login__logo {
  width: 150px;
  height: auto;
}

.login__title {
  font-size: 2.4rem;
}

/* KPIs */
.kpis {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(150px, 1fr));
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.kpi {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
  padding: 16px 18px;
  border: 1px solid var(--line);
  border-left: 4px solid var(--tone);
  border-radius: var(--radius);
  background: var(--panel);
  color: var(--cream);
  font: inherit;
  text-align: start;
  cursor: pointer;
}

.kpi[aria-pressed='true'] {
  background: var(--tone-bg);
  border-color: var(--tone);
}

.kpi__n {
  font-family: var(--font-display);
  font-size: 2rem;
  line-height: 1;
  color: var(--tone);
  font-variant-numeric: tabular-nums;
}

.kpi__l {
  font-size: 0.85rem;
  color: var(--cream-dim);
}

/* Filtros */
.toolbar {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.toolbar__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px 18px;
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 38px;
  padding: 0 14px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: transparent;
  color: var(--cream-dim);
  font: inherit;
  font-size: 0.85rem;
  cursor: pointer;
}

.chip[aria-pressed='true'] {
  border-color: var(--tone);
  background: var(--tone-bg);
  color: var(--cream);
  font-weight: 600;
}

.chip__n {
  min-width: 22px;
  padding: 0 6px;
  border-radius: 999px;
  background: rgba(0, 0, 0, 0.25);
  font-size: 0.75rem;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

.search {
  flex: 1 1 260px;
  display: flex;
}

.search input {
  flex: 1;
}

.empty {
  margin: 0;
  padding: 36px 20px;
  border: 1px dashed var(--line);
  border-radius: var(--radius);
  color: var(--cream-dim);
  text-align: center;
}

/* Pedidos */
.orders {
  display: flex;
  flex-direction: column;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.order {
  border: 1px solid var(--line);
  border-left: 4px solid var(--tone);
  border-radius: var(--radius);
  background: var(--panel);
}

.order__open {
  display: flex;
  align-items: center;
  gap: 14px;
  width: 100%;
  padding: 14px 16px;
  border: 0;
  border-radius: var(--radius);
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: start;
  cursor: pointer;
}

.order__open:hover {
  background: rgba(244, 233, 216, 0.03);
}

.order__pics {
  display: flex;
  flex: none;
}

.order__pics img {
  width: 34px;
  height: 52px;
  object-fit: contain;
}

.order__pics img + img {
  margin-left: -12px;
}

.order__main {
  display: flex;
  flex-direction: column;
  gap: 2px;
  flex: 1;
  min-width: 0;
}

.order__name {
  font-size: 1.05rem;
  font-weight: 600;
}

.order__items {
  color: var(--cream);
  font-size: 0.9rem;
}

.order__when {
  font-size: 0.8rem;
  color: var(--cream-dim);
}

.late {
  margin-left: 6px;
  color: var(--alert);
  font-weight: 600;
}

.order__side {
  display: flex;
  flex-direction: column;
  align-items: flex-end;
  gap: 6px;
  flex: none;
}

.order__total {
  font-size: 1.1rem;
  font-variant-numeric: tabular-nums;
}

.badges {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 6px;
  margin: 0;
}

.badge {
  padding: 3px 10px;
  border: 1px solid var(--tone);
  border-radius: 999px;
  background: var(--tone-bg);
  color: var(--tone);
  font-size: 0.74rem;
  font-weight: 600;
  white-space: nowrap;
}

.order__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 0 16px 14px;
}

.order__actions .primary {
  margin-left: auto;
}

.order__note {
  margin: 0;
  padding: 0 16px 14px;
  font-size: 0.82rem;
  color: var(--cream-dim);
}

@media (max-width: 560px) {
  .order__open {
    flex-wrap: wrap;
  }

  .order__side {
    flex-direction: row;
    align-items: center;
    width: 100%;
  }

  .order__actions .primary {
    width: 100%;
  }
}

/* Celular: los filtros ya muestran los conteos, así que el resumen grande sobra y los filtros van en una fila deslizable */
@media (max-width: 600px) {
  .kpis {
    display: none;
  }

  .chips {
    flex-wrap: nowrap;
    overflow-x: auto;
    margin-inline: calc(-1 * clamp(20px, 4vw, 44px));
    padding-inline: clamp(20px, 4vw, 44px);
    scrollbar-width: none;
  }

  .chip {
    flex: none;
  }
}

/* Puntos de venta */
.field--wide {
  grid-column: 1 / -1;
}

.hint {
  font-size: 0.78rem;
  color: var(--cream-dim);
}

.cities {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(300px, 1fr));
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.cities .box__t {
  display: flex;
  align-items: center;
  gap: 8px;
}

.places {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.place {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  padding: 10px 0;
  border-bottom: 1px solid rgba(244, 233, 216, 0.08);
}

.place:last-child {
  border-bottom: 0;
}

.place__name {
  flex: 1 1 100%;
  font-weight: 600;
}

.place__nomap {
  font-size: 0.8rem;
  color: var(--cream-dim);
}

.ghost--danger:hover:not(:disabled) {
  border-color: var(--alert);
  background: var(--alert-bg);
  color: var(--alert);
}

.infobox {
  margin: 0;
  padding: 14px 16px;
  border: 1px solid var(--gold);
  border-radius: 12px;
  background: rgba(201, 162, 74, 0.1);
  font-size: 0.92rem;
}

/* Usuarios */
.user {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 4px 10px;
  flex: 1 1 220px;
}

.user__mail {
  flex-basis: 100%;
  font-size: 0.85rem;
  color: var(--cream-dim);
  overflow-wrap: anywhere;
}

.side__me {
  margin: 0 0 4px;
  padding: 0 14px;
  font-size: 0.8rem;
  color: var(--cream-dim);
}

/* Precios */
.prices {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 14px;
}

/* Modales */
.modal {
  width: min(560px, calc(100vw - 24px));
  max-height: calc(100dvh - 24px);
  padding: 0;
  border: 1px solid var(--line);
  border-radius: 20px;
  background: var(--wine-800);
  color: var(--cream);
  box-shadow: 0 30px 80px rgba(0, 0, 0, 0.55);
}

.modal--wide {
  width: min(780px, calc(100vw - 24px));
}

dialog:modal {
  overscroll-behavior: contain;
}

dialog::backdrop {
  overflow: hidden;
  overscroll-behavior: contain;
  background: rgba(10, 1, 1, 0.7);
  backdrop-filter: blur(3px);
}

.modal__head {
  position: sticky;
  top: 0;
  z-index: 1;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 12px;
  padding: 22px 24px 14px;
  background: var(--wine-800);
  border-bottom: 1px solid var(--line);
}

.modal__head .eyebrow {
  margin: 0 0 6px;
  letter-spacing: 0.2em;
}

.modal__head .badges {
  justify-content: flex-start;
  margin-top: 10px;
}

.modal__title {
  font-size: clamp(1.5rem, 4vw, 2rem);
  line-height: 1.05;
}

.x {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border: 1px solid var(--line);
  border-radius: 50%;
  background: transparent;
  color: var(--cream);
  font-size: 1rem;
  cursor: pointer;
}

.x:hover {
  background: var(--panel);
}

.modal__body {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 16px 24px 24px;
}

.modal__foot {
  position: sticky;
  bottom: 0;
  display: flex;
  justify-content: flex-end;
  padding: 14px 24px;
  border-top: 1px solid var(--line);
  background: var(--wine-800);
}

.warnbox {
  margin: 16px 24px 0;
  padding: 12px 14px;
  border: 1px solid var(--warn);
  border-radius: 12px;
  background: var(--warn-bg);
  color: var(--warn);
  font-weight: 500;
}

/* Avance del pedido */
.steps {
  display: flex;
  gap: 6px;
  margin: 0;
  padding: 16px 24px 0;
  list-style: none;
}

.steps li {
  flex: 1;
}

.steps button {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 10px 4px;
  border: 1px solid var(--line);
  border-radius: 12px;
  background: transparent;
  color: var(--cream-dim);
  font: inherit;
  font-size: 0.8rem;
  cursor: pointer;
}

.steps__dot {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border: 1px solid var(--line);
  border-radius: 50%;
  font-size: 0.8rem;
  font-weight: 700;
}

.steps .done button {
  color: var(--cream);
}

.steps .done .steps__dot {
  border-color: var(--ok);
  background: var(--ok-bg);
  color: var(--ok);
}

.steps .now button {
  border-color: var(--cream);
  background: var(--panel);
  font-weight: 600;
}

.steps .now .steps__dot {
  border-color: var(--cream);
  background: var(--cream);
  color: var(--wine-800);
}

.box {
  padding: 16px 18px;
  border: 1px solid var(--line);
  border-radius: 14px;
  background: var(--panel);
}

.box p {
  margin: 0 0 6px;
}

.box--gift {
  border-color: var(--gold);
}

.box__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 10px;
  margin-bottom: 8px;
}

.box__t {
  margin: 0 0 8px;
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: var(--gold);
}

.box__head .box__t {
  margin: 0;
}

.items {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0 0 10px;
  padding: 0;
  list-style: none;
}

.items li {
  display: flex;
  align-items: center;
  gap: 12px;
}

.items img {
  width: 40px;
  height: 60px;
  object-fit: contain;
}

.total {
  display: flex;
  align-items: baseline;
  gap: 10px;
  padding-top: 10px;
  border-top: 1px dashed var(--line);
}

.total strong {
  font-size: 1.25rem;
}

.data {
  display: flex;
  flex-direction: column;
  margin: 0;
}

.data__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 2px 12px;
  padding: 8px 0;
  border-bottom: 1px solid rgba(244, 233, 216, 0.08);
}

.data__row:last-child {
  border-bottom: 0;
}

.data__row dt {
  flex: 0 0 150px;
  font-size: 0.8rem;
  color: var(--cream-dim);
}

.data__row dd {
  flex: 1 1 200px;
  margin: 0;
  font-size: 0.98rem;
  overflow-wrap: anywhere;
}

.data__row--guia {
  margin-top: 8px;
  padding: 10px 12px;
  border: 1px solid var(--info);
  border-radius: 12px;
  background: var(--info-bg);
}

.mono {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 0.85rem !important;
}

.copy {
  flex: none;
  min-width: 72px;
  min-height: 34px;
  padding: 0 12px;
  border: 1px solid var(--line);
  border-radius: 999px;
  background: transparent;
  color: var(--cream);
  font: inherit;
  font-size: 0.78rem;
  cursor: pointer;
}

.copy:hover {
  background: var(--panel);
  border-color: var(--cream-dim);
}

.copy--main {
  border-color: var(--gold);
  color: var(--gold);
}

.row {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 10px;
}

.letter {
  margin: 8px 0 10px;
  padding: 14px 16px;
  border-left: 3px solid var(--gold);
  border-radius: 6px;
  background: rgba(244, 233, 216, 0.06);
  font-family: Georgia, serif;
  font-style: italic;
  font-size: 1.02rem;
  white-space: pre-wrap;
}

.box--meta {
  opacity: 0.9;
}

@media (max-width: 560px) {
  .modal {
    width: 100vw;
    max-width: 100vw;
    max-height: 94dvh;
    margin: auto 0 0;
    border-radius: 20px 20px 0 0;
  }

  .modal__head,
  .modal__body,
  .modal__foot {
    padding-inline: 16px;
  }

  .steps {
    padding-inline: 16px;
  }

  .steps button {
    font-size: 0.72rem;
  }

  .modal__foot .primary {
    width: 100%;
  }

  .data__row dt {
    flex-basis: 100%;
  }
}

/* Confirmación */
.confirm {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 26px 24px 22px;
}

.confirm__btns {
  display: flex;
  flex-wrap: wrap;
  justify-content: flex-end;
  gap: 10px;
}

/* Aviso flotante */
.toast {
  position: fixed;
  left: 50%;
  bottom: 24px;
  z-index: 50;
  margin: 0;
  padding: 12px 20px;
  border-radius: 999px;
  background: var(--cream);
  color: var(--wine-800);
  font-weight: 600;
  box-shadow: 0 12px 30px rgba(0, 0, 0, 0.4);
  opacity: 0;
  translate: -50% 12px;
  pointer-events: none;
  transition:
    opacity 0.2s,
    translate 0.2s;
}

.toast--on {
  opacity: 1;
  translate: -50% 0;
}

@media (prefers-reduced-motion: reduce) {
  .toast {
    transition: opacity 0.2s;
    translate: -50% 0;
  }
}
</style>
