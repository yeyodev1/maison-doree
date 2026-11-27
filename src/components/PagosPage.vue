<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { ENTREGA, ENVIO, FLAVORS, MOTIVOS, WHATSAPP } from '../data'
import ShippingBar from './ShippingBar.vue'

// /pagar: tienda (elige sabores y tamaños, paga con tarjeta por PayPhone)
// /pagar?monto=42&concepto=Pedido%20Juan: cobro de monto libre
// /pay-response: PayPhone vuelve aquí y confirmamos el pago
const props = defineProps<{ respuesta: boolean }>()
const q = new URLSearchParams(location.search)
const libre = q.has('monto')
const money = (n: number) => `$${n.toFixed(2).replace('.', ',')}`

const SIZES = [
  { id: '750', ml: '750 ml', img: 'bottle' },
  { id: '375', ml: '375 ml', img: 'ticket' },
  { id: '160', ml: '160 ml', img: 'mini' },
] as const

// Tienda
const precios = ref<Record<string, number> | null>(null)
const cant = reactive<Record<string, number>>({})
const key = (sabor: string, tam: string) => `${sabor}|${tam}`
const sabor = q.get('sabor')
if (sabor && FLAVORS.some((f) => f.id === sabor)) cant[key(sabor, '750')] = 1

function step(k: string, d: number) {
  cant[k] = Math.max(0, Math.min(99, (cant[k] || 0) + d))
}

const items = computed(() =>
  Object.entries(cant)
    .filter(([, n]) => n > 0)
    .map(([k, n]) => {
      const [s, tam] = k.split('|')
      return { sabor: s, tam, cant: n }
    }),
)
const total = computed(() => items.value.reduce((t, it) => t + (precios.value?.[it.tam] ?? 0) * it.cant, 0))

// Formulario
const monto = ref<number | null>(Number(q.get('monto')) || null)
const concepto = ref(q.get('concepto') ?? '')
const cliente = reactive({ nombre: '', telefono: '', email: '', direccion: '', ciudad: '' })
// Regalo: misma caja envuelta de siempre + carta escrita a mano, gratis
const esRegalo = ref(q.has('regalo'))
const regalo = reactive({ para: '', de: '', motivo: '', mensaje: '' })
const enviando = ref(false)
const error = ref('')

async function pagar() {
  error.value = ''
  if (!libre && !items.value.length) {
    error.value = 'Agrega al menos una botella.'
    return
  }
  enviando.value = true
  try {
    const res = await fetch('/api/payphone', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(libre ? { monto: monto.value, concepto: concepto.value, cliente } : { items: items.value, cliente, ...(esRegalo.value && { regalo }) }),
    })
    const data = await res.json()
    if (!res.ok || !data.url) throw new Error(data.error || 'No pudimos iniciar el pago.')
    location.href = data.url
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'No pudimos iniciar el pago.'
    enviando.value = false
  }
}

// Respuesta
type Resultado = { status: string; amount?: number; reference?: string; authorizationCode?: string; transactionId?: number; cardBrand?: string; lastDigits?: string; message?: string }
const resultado = ref<Resultado | null>(null)

let robots: HTMLMetaElement | null = null
const prevTitle = document.title
onMounted(async () => {
  document.title = 'Comprar — Maison Dorée'
  robots = document.createElement('meta')
  robots.name = 'robots'
  robots.content = 'noindex, nofollow'
  document.head.appendChild(robots)

  if (!props.respuesta) {
    if (!libre) precios.value = await fetch('/api/precios').then((r) => r.json()).catch(() => null)
    return
  }
  try {
    const res = await fetch(`/api/payphone?${new URLSearchParams({ id: q.get('id') ?? '', clientTransactionId: q.get('clientTransactionId') ?? '' })}`)
    resultado.value = await res.json()
  } catch {
    resultado.value = { status: 'Error', message: 'No pudimos confirmar el pago. Escríbenos por WhatsApp.' }
  }
})
onBeforeUnmount(() => {
  document.title = prevTitle
  robots?.remove()
})
</script>

<template>
  <ShippingBar v-if="!libre" />
  <header class="top">
    <a class="top__brand" href="/" aria-label="Maison Dorée, ir al inicio">
      <img src="/images/wordmark.png" alt="Maison Dorée" width="180" height="53" />
      <span>Ecuadorian &amp; French cream liqueur</span>
    </a>
  </header>

  <main class="pay">
    <!-- Respuesta de PayPhone -->
    <section v-if="respuesta" class="card" aria-live="polite">
      <template v-if="!resultado">
        <p class="eyebrow">Pagos</p>
        <h1 class="display title">Confirmando tu pago…</h1>
      </template>

      <template v-else-if="resultado.status === 'Approved'">
        <p class="eyebrow">Pago aprobado</p>
        <h1 class="display title">¡Gracias!</h1>
        <p class="sub">Recibimos tu pago. Te escribiremos para coordinar la entrega.</p>
        <dl class="facts">
          <div><dt>Monto</dt><dd>{{ money(resultado.amount ?? 0) }}</dd></div>
          <div v-if="resultado.reference"><dt>Pedido</dt><dd>{{ resultado.reference }}</dd></div>
          <div v-if="resultado.cardBrand"><dt>Tarjeta</dt><dd>{{ resultado.cardBrand }} ···· {{ resultado.lastDigits }}</dd></div>
          <div><dt>Autorización</dt><dd>{{ resultado.authorizationCode }}</dd></div>
          <div><dt>Transacción</dt><dd>{{ resultado.transactionId }}</dd></div>
        </dl>
        <a class="btn btn--solid" href="/">Volver a Maison Dorée</a>
      </template>

      <template v-else>
        <p class="eyebrow">Pago no completado</p>
        <h1 class="display title">No se realizó el cobro</h1>
        <p class="sub">{{ resultado.status === 'Error' ? resultado.message : 'El pago fue cancelado o rechazado. No se debitó nada de tu tarjeta.' }}</p>
        <div class="actions">
          <a class="btn btn--solid" href="/pagar">Intentar de nuevo</a>
          <a class="btn" :href="WHATSAPP" target="_blank" rel="noopener">Escríbenos por WhatsApp</a>
        </div>
      </template>
    </section>

    <!-- Tienda / cobro libre -->
    <form v-else class="card" :class="{ 'card--wide': !libre }" aria-labelledby="pay-title" @submit.prevent="pagar">
      <p class="eyebrow">{{ libre ? 'Pagos' : 'Tienda' }}</p>
      <h1 id="pay-title" class="display title">{{ libre ? 'Paga tu pedido' : 'Compra en línea' }}</h1>
      <p class="sub">Pago seguro con tarjeta de crédito o débito a través de PayPhone. Precios con IVA incluido.</p>

      <template v-if="libre">
        <div class="fields">
          <label>
            <span>Monto a pagar (USD, IVA incluido)</span>
            <input v-model.number="monto" type="number" inputmode="decimal" min="1" max="10000" step="0.01" required placeholder="0,00" />
          </label>
          <label>
            <span>Concepto</span>
            <input v-model="concepto" type="text" maxlength="100" placeholder="Ej.: Pedido de 6 botellas" />
          </label>
        </div>
      </template>

      <template v-else>
        <p v-if="!precios" class="sub">Cargando precios…</p>
        <ul v-else class="shop">
          <li v-for="f in FLAVORS" :key="f.id" class="item" :style="{ '--accent': f.accent }">
            <img class="item__img" :src="f.bottle" :alt="f.name" width="215" height="900" loading="lazy" />
            <div class="item__body">
              <h2 class="display item__name">{{ f.name }}</h2>
              <div v-for="s in SIZES" :key="s.id" class="row">
                <span class="row__label">{{ s.ml }} <strong>{{ money(precios[s.id]) }}</strong></span>
                <div class="stepper">
                  <button type="button" :aria-label="`Quitar ${f.name} ${s.ml}`" @click="step(key(f.id, s.id), -1)">−</button>
                  <output :aria-label="`${f.name} ${s.ml}`">{{ cant[key(f.id, s.id)] || 0 }}</output>
                  <button type="button" :aria-label="`Agregar ${f.name} ${s.ml}`" @click="step(key(f.id, s.id), 1)">+</button>
                </div>
              </div>
            </div>
          </li>
        </ul>
      </template>

      <section v-if="!libre" class="wrap" :class="{ 'wrap--on': esRegalo }" aria-labelledby="regalo-title">
        <div class="wrap__head">
          <img src="/images/caja-regalo.jpg" alt="" width="1600" height="1986" />
          <div>
            <h2 id="regalo-title" class="wrap__title">¿Es un regalo?</h2>
            <p class="wrap__text">Todas las botellas van envueltas en nuestro papel color vino con el cóndor. Si es un regalo, escribimos tu carta a mano. <strong>Gratis.</strong></p>
          </div>
        </div>
        <label class="switch">
          <input v-model="esRegalo" type="checkbox" />
          <span>Sí, es un regalo: incluir carta escrita a mano</span>
        </label>

        <div v-if="esRegalo" class="fields fields--gift">
          <div class="pair">
            <label>
              <span>Para (quién recibe)</span>
              <input v-model="regalo.para" type="text" maxlength="80" required placeholder="Ej.: María" />
            </label>
            <label>
              <span>De parte de</span>
              <input v-model="regalo.de" type="text" maxlength="80" required placeholder="Ej.: Andrés" />
            </label>
          </div>
          <label>
            <span>Motivo</span>
            <select v-model="regalo.motivo" required>
              <option value="" disabled>Elige la ocasión</option>
              <option v-for="m in MOTIVOS" :key="m">{{ m }}</option>
            </select>
          </label>
          <label>
            <span>¿Qué quieres que diga la carta?</span>
            <textarea v-model="regalo.mensaje" rows="5" maxlength="600" required placeholder="Escribe tu dedicatoria o cuéntanos la idea y nosotros la escribimos a mano."></textarea>
            <small class="count">{{ regalo.mensaje.length }}/600</small>
          </label>
        </div>
      </section>

      <fieldset class="fields">
        <legend>{{ libre ? 'Tus datos (opcional)' : esRegalo ? 'Tus datos y la dirección de quien recibe' : 'Datos de entrega' }}</legend>
        <label>
          <span>Nombre</span>
          <input v-model="cliente.nombre" type="text" maxlength="80" autocomplete="name" :required="!libre" />
        </label>
        <label>
          <span>Teléfono</span>
          <input v-model="cliente.telefono" type="tel" maxlength="15" autocomplete="tel" placeholder="09…" :required="!libre" />
        </label>
        <label>
          <span>Correo</span>
          <input v-model="cliente.email" type="email" maxlength="120" autocomplete="email" />
        </label>
        <template v-if="!libre">
          <label>
            <span>{{ esRegalo ? 'Dirección de quien recibe el regalo' : 'Dirección de entrega' }}</span>
            <input v-model="cliente.direccion" type="text" maxlength="200" autocomplete="street-address" required />
          </label>
          <label>
            <span>Ciudad</span>
            <input v-model="cliente.ciudad" type="text" maxlength="60" autocomplete="address-level2" />
          </label>
        </template>
      </fieldset>

      <p v-if="error" class="error" role="alert">{{ error }}</p>

      <button class="btn btn--solid pay__btn" type="submit" :disabled="enviando">
        <template v-if="enviando">Abriendo PayPhone…</template>
        <template v-else-if="libre">{{ monto ? `Pagar ${money(monto)}` : 'Pagar' }}</template>
        <template v-else>{{ total ? `Pagar ${money(total)}` : 'Pagar' }}</template>
      </button>
      <ul v-if="!libre" class="perks">
        <li>{{ ENVIO }}</li>
        <li>{{ ENTREGA }}</li>
        <li>Te escribimos por WhatsApp para coordinar la entrega</li>
      </ul>
    </form>
  </main>

  <footer class="bottom">
    <p>Bebe con moderación. Prohibida su venta a menores de 18 años.</p>
  </footer>
</template>

<style scoped>
.top {
  display: flex;
  justify-content: center;
  padding: 28px var(--gutter) 0;
}

.top__brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.top__brand img {
  width: clamp(120px, 12vw, 170px);
  height: auto;
}

.top__brand span {
  font-family: var(--font-ecuadorian);
  font-size: 0.8rem;
  white-space: nowrap;
}

.pay {
  display: grid;
  place-items: center;
  min-height: 70vh;
  padding: clamp(40px, 8vh, 80px) 16px;
}

.card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  width: 100%;
  max-width: 480px;
  padding: clamp(28px, 5vw, 44px);
  border: 1px solid var(--cream-faint);
  border-radius: 24px;
  background: linear-gradient(180deg, rgba(244, 233, 216, 0.05), transparent);
  text-align: center;
}

.card--wide {
  max-width: 760px;
}

.card .eyebrow {
  margin: 0;
}

.title {
  margin: 0;
  font-size: clamp(2rem, 7vw, 3.2rem);
}

.sub {
  margin: 0;
  color: var(--cream-dim);
  text-wrap: balance;
}

/* Productos */
.shop {
  display: grid;
  gap: 14px;
  width: 100%;
  margin: 8px 0 0;
  padding: 0;
  list-style: none;
}

.item {
  display: grid;
  grid-template-columns: 56px 1fr;
  align-items: center;
  gap: 16px;
  padding: 16px;
  border: 1px solid var(--cream-faint);
  border-radius: 18px;
  text-align: left;
}

.item__img {
  width: 56px;
  height: 160px;
  object-fit: contain;
  filter: drop-shadow(0 10px 18px color-mix(in srgb, var(--accent) 40%, transparent));
}

.item__name {
  margin: 0 0 6px;
  font-size: 1.3rem;
}

.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 6px 0;
  border-top: 1px solid var(--cream-faint);
}

.row__label {
  font-size: 0.9rem;
  color: var(--cream-dim);
}

.row__label strong {
  margin-left: 6px;
  color: var(--cream);
  font-weight: 600;
}

.stepper {
  display: flex;
  align-items: center;
  gap: 4px;
}

.stepper button {
  width: 40px;
  height: 40px;
  border: 1px solid var(--cream-faint);
  border-radius: 50%;
  background: transparent;
  color: var(--cream);
  font-size: 1.1rem;
}

.stepper button:hover {
  border-color: var(--cream);
}

.stepper output {
  min-width: 28px;
  text-align: center;
  font-variant-numeric: tabular-nums;
}

/* Formulario */
.fields {
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 100%;
  margin: 8px 0 0;
  padding: 0;
  border: 0;
  text-align: left;
}

.fields legend {
  margin-bottom: 4px;
  font-size: 0.78rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--gold);
}

.fields label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 0.78rem;
  letter-spacing: 0.06em;
  color: var(--cream-dim);
}

.fields input {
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

.fields input:focus-visible,
.stepper button:focus-visible {
  outline: 2px solid var(--gold);
  outline-offset: 1px;
}

.pay__btn {
  width: 100%;
  margin-top: 8px;
  justify-content: center;
}

.pay__btn:disabled {
  opacity: 0.6;
  cursor: progress;
}

.perks {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 0.85rem;
  color: var(--cream-dim);
}

.perks li::before {
  content: '✦';
  margin-right: 10px;
  color: var(--gold);
  font-size: 0.7rem;
}

/* Regalo */
.wrap {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
  margin-top: 8px;
  padding: 18px;
  border: 1px solid var(--cream-faint);
  border-radius: 18px;
  text-align: left;
  transition: border-color 0.35s var(--ease-out);
}

.wrap--on {
  border-color: var(--gold);
}

.wrap__head {
  display: flex;
  align-items: center;
  gap: 16px;
}

.wrap__head img {
  flex: none;
  width: 72px;
  height: 90px;
  object-fit: cover;
  border-radius: 40px 40px 10px 10px;
  background: #efe3cf;
}

.wrap__title {
  margin: 0 0 4px;
  font-family: var(--font-display);
  font-weight: 400;
  font-size: 1.3rem;
}

.wrap__text {
  margin: 0;
  font-size: 0.88rem;
  color: var(--cream-dim);
}

.wrap__text strong {
  color: var(--gold);
  font-weight: 600;
}

.switch {
  display: flex;
  align-items: center;
  gap: 12px;
  min-height: 44px;
  cursor: pointer;
  font-size: 0.95rem;
}

.switch input {
  flex: none;
  width: 22px;
  height: 22px;
  margin: 0;
  accent-color: var(--gold);
}

.fields--gift {
  margin: 0;
}

.pair {
  display: flex;
  flex-wrap: wrap;
  gap: 14px;
}

.pair label {
  flex: 1 1 200px;
}

.fields select,
.fields textarea {
  padding: 12px 14px;
  border: 1px solid var(--cream-faint);
  border-radius: 12px;
  background: rgba(244, 233, 216, 0.04);
  color: var(--cream);
  font: inherit;
  font-size: 1rem;
  letter-spacing: normal;
}

.fields select {
  min-height: 48px;
}

.fields select option {
  background: var(--wine-800);
}

.fields textarea {
  resize: vertical;
  min-height: 120px;
}

.fields select:focus-visible,
.fields textarea:focus-visible,
.switch input:focus-visible {
  outline: 2px solid var(--gold);
  outline-offset: 1px;
}

.count {
  align-self: flex-end;
  font-size: 0.72rem;
  font-variant-numeric: tabular-nums;
}


.error {
  margin: 0;
  color: #f2a48f;
  font-size: 0.9rem;
}

.facts {
  display: grid;
  gap: 10px;
  width: 100%;
  margin: 8px 0;
}

.facts div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--cream-faint);
}

.facts dt {
  color: var(--cream-dim);
}

.facts dd {
  margin: 0;
  text-align: right;
  overflow-wrap: anywhere;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
}

.bottom {
  padding: 0 var(--gutter) 40px;
  text-align: center;
  font-size: 0.78rem;
  color: var(--cream-dim);
}
</style>
