<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import AdminResenas from './AdminResenas.vue'

// /admin: panel de la tienda (precios y pedidos). Credenciales en las variables ADMIN_EMAIL / ADMIN_PASSWORD de Vercel.
interface Pedido {
  id: string
  fecha: string
  estado: 'Pendiente' | 'Approved' | 'Canceled'
  total: number
  detalle: string
  cliente: { nombre?: string; telefono?: string; email?: string; direccion?: string; ciudad?: string }
  regalo?: { para: string; de: string; motivo: string; mensaje: string }
  factura?: { ruc: string; razon: string; email: string; direccion: string }
  entrega?: (typeof ENTREGAS)[number]
  guia?: string
  autorizacion?: string
  tarjeta?: string
}

const SIZES = [
  { id: '750', ml: '750 ml · Botella' },
  { id: '375', ml: '375 ml · Media' },
  { id: '160', ml: '160 ml · Mini' },
] as const
const ESTADO = { Approved: 'Pagado', Pendiente: 'Sin pagar', Canceled: 'Cancelado' } as const
const ENTREGAS = ['Por preparar', 'Carta lista', 'Enviado', 'Entregado'] as const
const TABS = [
  { id: 'pedidos', label: 'Pedidos' },
  { id: 'resenas', label: 'Reseñas' },
  { id: 'precios', label: 'Precios' },
] as const
const tab = ref<(typeof TABS)[number]['id']>('pedidos')

const money = (n: number) => `$${n.toFixed(2).replace('.', ',')}`
const fecha = (iso: string) => new Date(iso).toLocaleString('es-EC', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Guayaquil' })
const wa = (tel = '') => `https://wa.me/${tel.replace(/^\+/, '').replace(/^0/, '593')}`

const sesion = ref<boolean | null>(null)
const login = reactive({ email: '', password: '' })
const error = ref('')
const cargando = ref(false)

const precios = reactive<Record<string, number>>({})
const mayorista = reactive<Record<string, number>>({})
const aviso = ref('')
const avisoMayorista = ref('')
const pedidos = ref<Pedido[]>([])
const soloPagados = ref(true)
const soloRegalos = ref(false)
const lista = computed(() =>
  pedidos.value.filter((p) => (!soloPagados.value || p.estado === 'Approved') && (!soloRegalos.value || p.regalo)),
)
const porPreparar = computed(() => pedidos.value.filter((p) => p.estado === 'Approved' && (p.entrega === 'Por preparar' || p.entrega === 'Carta lista')).length)
const vendido = computed(() => pedidos.value.filter((p) => p.estado === 'Approved').reduce((t, p) => t + p.total, 0))

async function cargar() {
  const res = await fetch('/api/admin')
  sesion.value = res.ok
  if (!res.ok) return
  pedidos.value = ((await res.json()) as Pedido[]).map((p) => ({ ...p, entrega: p.entrega ?? 'Por preparar' }))
  Object.assign(precios, await fetch('/api/precios').then((r) => r.json()))
  Object.assign(mayorista, await fetch('/api/precios?tipo=mayorista').then((r) => r.json()))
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
  await fetch('/api/admin', { method: 'DELETE' })
  sesion.value = false
}

async function guardarPrecios() {
  aviso.value = ''
  cargando.value = true
  const res = await fetch('/api/precios', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(precios) })
  cargando.value = false
  const data = await res.json().catch(() => ({}))
  if (res.status === 401) sesion.value = false
  aviso.value = res.ok ? 'Precios guardados. Ya se ven en la tienda.' : data.error || 'No se pudo guardar.'
}

async function guardarMayorista() {
  avisoMayorista.value = ''
  cargando.value = true
  const res = await fetch('/api/precios?tipo=mayorista', { method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(mayorista) })
  cargando.value = false
  const data = await res.json().catch(() => ({}))
  if (res.status === 401) sesion.value = false
  avisoMayorista.value = res.ok ? 'Precios de distribuidores guardados. Ya se ven en /distribuidores.' : data.error || 'No se pudo guardar.'
}

// Entrega de cada pedido: quien arma la caja y escribe la carta va marcando el avance
const guardando = ref('')
async function guardarEntrega(p: Pedido) {
  guardando.value = p.id
  const res = await fetch('/api/admin', {
    method: 'PATCH',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ id: p.id, entrega: p.entrega, guia: p.guia ?? '' }),
  })
  guardando.value = ''
  if (res.status === 401) sesion.value = false
  else if (res.ok) Object.assign(p, await res.json())
}
const avisarCliente = (p: Pedido) =>
  `${wa(p.cliente.telefono)}?text=${encodeURIComponent(
    `Hola ${p.cliente.nombre ?? ''}, tu pedido de Maison Dorée ya va en camino por Servientrega${p.guia ? ` (guía ${p.guia})` : ''}. Llega en 24 a 72 horas. ¡Gracias!`,
  )}`

let robots: HTMLMetaElement | null = null
const prevTitle = document.title
onMounted(() => {
  document.title = 'Panel — Maison Dorée'
  robots = document.createElement('meta')
  robots.name = 'robots'
  robots.content = 'noindex, nofollow'
  document.head.appendChild(robots)
  cargar()
})
onBeforeUnmount(() => {
  document.title = prevTitle
  robots?.remove()
})
</script>

<template>
  <header class="top">
    <a class="top__brand" href="/" aria-label="Maison Dorée, ir al inicio">
      <img src="/images/wordmark.png" alt="Maison Dorée" width="180" height="53" />
    </a>
    <button v-if="sesion" type="button" class="btn top__out" @click="salir">Salir</button>
  </header>

  <main class="admin">
    <p v-if="sesion === null" class="sub">Cargando…</p>

    <!-- Login -->
    <form v-else-if="!sesion" class="card card--login" @submit.prevent="entrar">
      <p class="eyebrow">Panel</p>
      <h1 class="display title">Entrar</h1>
      <label>
        <span>Correo</span>
        <input v-model="login.email" type="email" autocomplete="username" required />
      </label>
      <label>
        <span>Contraseña</span>
        <input v-model="login.password" type="password" autocomplete="current-password" required />
      </label>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <button class="btn btn--solid" type="submit" :disabled="cargando">Entrar</button>
    </form>

    <template v-else>
      <nav class="tabs" aria-label="Secciones del panel">
        <button
          v-for="t in TABS"
          :key="t.id"
          type="button"
          class="tabs__btn"
          :aria-current="tab === t.id ? 'page' : undefined"
          @click="tab = t.id"
        >
          {{ t.label }}<span v-if="t.id === 'pedidos' && porPreparar" class="tabs__count">{{ porPreparar }}</span>
        </button>
      </nav>

      <AdminResenas v-if="tab === 'resenas'" @salir="sesion = false" />

      <!-- Precios -->
      <form v-if="tab === 'precios'" class="card" @submit.prevent="guardarPrecios">
        <header class="card__head">
          <h2 class="display h2">Precios de la tienda</h2>
          <p class="sub">Precio de venta al público (PVP) con IVA incluido. Es el mismo para todos los sabores. También es el PVP sugerido en /distribuidores.</p>
        </header>
        <div class="prices">
          <label v-for="s in SIZES" :key="s.id">
            <span>{{ s.ml }}</span>
            <input v-model.number="precios[s.id]" type="number" inputmode="decimal" min="1" max="1000" step="0.01" required />
          </label>
        </div>
        <div class="card__foot">
          <p class="note" aria-live="polite">{{ aviso }}</p>
          <button class="btn btn--solid" type="submit" :disabled="cargando">Guardar precios</button>
        </div>
      </form>

      <form v-if="tab === 'precios'" class="card" @submit.prevent="guardarMayorista">
        <header class="card__head">
          <h2 class="display h2">Precios para distribuidores</h2>
          <p class="sub">Precio mayorista por unidad, IVA incluido. Se ven en <a class="link" href="/distribuidores" target="_blank" rel="noopener">/distribuidores</a>.</p>
        </header>
        <div class="prices">
          <label v-for="s in SIZES" :key="s.id">
            <span>{{ s.ml }}</span>
            <input v-model.number="mayorista[s.id]" type="number" inputmode="decimal" min="1" max="1000" step="0.01" required />
          </label>
        </div>
        <div class="card__foot">
          <p class="note" aria-live="polite">{{ avisoMayorista }}</p>
          <button class="btn btn--solid" type="submit" :disabled="cargando">Guardar precios</button>
        </div>
      </form>

      <!-- Pedidos -->
      <section v-if="tab === 'pedidos'" class="card" aria-labelledby="pedidos-title">
        <header class="card__head card__head--row">
          <div>
            <h2 id="pedidos-title" class="display h2">Pedidos</h2>
            <p class="sub">Vendido con tarjeta: <strong>{{ money(vendido) }}</strong></p>
          </div>
          <div class="filters">
            <label class="check"><input v-model="soloPagados" type="checkbox" /> Solo pagados</label>
            <label class="check"><input v-model="soloRegalos" type="checkbox" /> Solo regalos</label>
          </div>
        </header>

        <p v-if="!lista.length" class="sub">Todavía no hay pedidos{{ soloPagados ? ' pagados' : '' }}{{ soloRegalos ? ' de regalo' : '' }}.</p>
        <ul v-else class="orders">
          <li v-for="p in lista" :key="p.id" class="order">
            <div class="order__top">
              <span class="badge" :class="`badge--${p.estado}`">{{ ESTADO[p.estado] }}</span>
              <span class="order__date">{{ fecha(p.fecha) }}</span>
              <strong class="order__total">{{ money(p.total) }}</strong>
            </div>
            <p class="order__detail">{{ p.detalle }}</p>
            <p class="order__client">
              <template v-if="p.cliente.nombre">{{ p.cliente.nombre }}</template>
              <a v-if="p.cliente.telefono" :href="wa(p.cliente.telefono)" target="_blank" rel="noopener">{{ p.cliente.telefono }}</a>
              <a v-if="p.cliente.email" :href="`mailto:${p.cliente.email}`">{{ p.cliente.email }}</a>
            </p>
            <p v-if="p.cliente.direccion" class="order__client">{{ p.cliente.direccion }}<template v-if="p.cliente.ciudad">, {{ p.cliente.ciudad }}</template></p>
            <p class="order__client"><strong>Factura:</strong>
              <template v-if="p.factura">{{ p.factura.razon }} · {{ p.factura.ruc }} · {{ p.factura.email }} · {{ p.factura.direccion }}</template>
              <template v-else>Consumidor final</template>
            </p>
            <div v-if="p.regalo" class="gift">
              <p class="gift__head">Regalo · carta a mano<template v-if="p.regalo.motivo"> · {{ p.regalo.motivo }}</template></p>
              <p><strong>Para:</strong> {{ p.regalo.para }} · <strong>De:</strong> {{ p.regalo.de }}</p>
              <p class="gift__msg">{{ p.regalo.mensaje }}</p>
            </div>
            <p v-if="p.autorizacion" class="order__meta">Autorización {{ p.autorizacion }}<template v-if="p.tarjeta"> · {{ p.tarjeta }}</template></p>
            <form v-if="p.estado === 'Approved'" class="ship" @submit.prevent="guardarEntrega(p)">
              <label>
                <span>Entrega</span>
                <select v-model="p.entrega" @change="guardarEntrega(p)">
                  <option v-for="e in ENTREGAS" :key="e" :value="e">{{ e }}</option>
                </select>
              </label>
              <label>
                <span>Guía Servientrega</span>
                <input v-model.trim="p.guia" type="text" maxlength="40" placeholder="N.º de guía" @change="guardarEntrega(p)" />
              </label>
              <span class="ship__state" aria-live="polite">{{ guardando === p.id ? 'Guardando…' : '' }}</span>
              <a v-if="p.cliente.telefono && (p.entrega === 'Enviado' || p.guia)" class="btn ship__wa" :href="avisarCliente(p)" target="_blank" rel="noopener">Avisar al cliente</a>
            </form>
          </li>
        </ul>
      </section>
    </template>
  </main>
</template>

<style scoped>
.tabs {
  position: sticky;
  top: 0;
  z-index: 5;
  display: flex;
  gap: 6px;
  padding: 6px;
  border: 1px solid var(--cream-faint);
  border-radius: 999px;
  background: var(--wine-900);
}

.tabs__btn {
  flex: 1;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 8px;
  min-height: 44px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  font-size: 0.78rem;
  font-weight: 500;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--cream-dim);
}

.tabs__btn[aria-current='page'] {
  background: var(--cream);
  color: var(--wine-800);
}

.tabs__count {
  display: grid;
  place-items: center;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 999px;
  background: var(--gold);
  color: var(--wine-900);
  font-size: 0.7rem;
  letter-spacing: 0;
}

.filters {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 18px;
}

.link {
  color: var(--gold);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.ship {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  gap: 10px 14px;
  margin-top: 6px;
  padding-top: 12px;
  border-top: 1px dashed var(--cream-faint);
}

.ship label {
  flex: 1 1 160px;
}

.ship select {
  min-height: 44px;
  padding: 0 12px;
  border: 1px solid var(--cream-faint);
  border-radius: 12px;
  background: var(--wine-800);
  color: var(--cream);
  font: inherit;
}

.ship input:not([type='checkbox']) {
  min-height: 44px;
}

.ship__state {
  font-size: 0.78rem;
  color: var(--cream-dim);
}

.ship__wa {
  min-height: 44px;
  padding: 0 18px;
  font-size: 0.68rem;
}

.gift {
  margin: 8px 0;
  padding: 12px 14px;
  border: 1px solid var(--gold);
  border-radius: 12px;
  font-size: 0.9rem;
}

.gift p {
  margin: 0 0 4px;
}

.gift__head {
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--gold);
}

.gift__msg {
  white-space: pre-wrap;
  font-style: italic;
}

.top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  max-width: 960px;
  margin: 0 auto;
  padding: 24px 16px 0;
}

.top__brand img {
  width: 140px;
  height: auto;
}

.admin {
  display: grid;
  gap: 20px;
  max-width: 960px;
  margin: 0 auto;
  padding: 32px 16px 80px;
}

.card {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: clamp(20px, 4vw, 32px);
  border: 1px solid var(--cream-faint);
  border-radius: 20px;
  background: linear-gradient(180deg, rgba(244, 233, 216, 0.05), transparent);
}

.card--login {
  width: 100%;
  max-width: 420px;
  margin: 8vh auto 0;
}

.card .eyebrow {
  margin: 0;
}

.card__head--row {
  display: flex;
  flex-wrap: wrap;
  align-items: end;
  justify-content: space-between;
  gap: 12px;
}

.card__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.title {
  margin: 0;
  font-size: 2.4rem;
}

.h2 {
  margin: 0 0 4px;
  font-size: 1.6rem;
}

.sub,
.note {
  margin: 0;
  color: var(--cream-dim);
}

.sub strong {
  color: var(--cream);
}

label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 0.78rem;
  letter-spacing: 0.06em;
  color: var(--cream-dim);
}

input:not([type='checkbox']) {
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

input:focus-visible {
  outline: 2px solid var(--gold);
  outline-offset: 1px;
}

.btn:disabled {
  opacity: 0.6;
}

.check {
  flex-direction: row;
  align-items: center;
  gap: 8px;
  font-size: 0.85rem;
}

.prices {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 14px;
}

.error {
  margin: 0;
  color: #f2a48f;
}

.orders {
  display: grid;
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.order {
  display: grid;
  gap: 6px;
  padding: 14px 16px;
  border: 1px solid var(--cream-faint);
  border-radius: 14px;
}

.order p {
  margin: 0;
}

.order__top {
  display: flex;
  align-items: center;
  gap: 10px;
}

.order__date {
  font-size: 0.82rem;
  color: var(--cream-dim);
}

.order__total {
  margin-left: auto;
  font-variant-numeric: tabular-nums;
}

.order__client {
  display: flex;
  flex-wrap: wrap;
  gap: 4px 14px;
  font-size: 0.9rem;
  color: var(--cream-dim);
}

.order__client a {
  color: var(--cream);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.order__meta {
  font-size: 0.78rem;
  color: var(--cream-dim);
}

.badge {
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 0.72rem;
  letter-spacing: 0.06em;
  border: 1px solid var(--cream-faint);
}

.badge--Approved {
  background: rgba(63, 143, 58, 0.25);
  border-color: rgba(120, 200, 110, 0.5);
}

.badge--Canceled {
  opacity: 0.6;
}
</style>
