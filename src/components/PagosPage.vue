<script setup lang="ts">
import { computed, nextTick, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { CAJA_EVENTO, ENTREGA, ENVIO, FLAVORS, TERMINOS_VERSION, WHATSAPP, type CajaTam } from '../data'
import ShippingBar from './ShippingBar.vue'

// /pagar: tienda en 3 pasos (botellas → regalo → entrega) y pago con tarjeta por PayPhone
// /pagar?monto=42&concepto=Pedido%20Juan: cobro de monto libre
// /pay-response: PayPhone vuelve aquí y confirmamos el pago
const props = defineProps<{ respuesta: boolean }>()
const q = new URLSearchParams(location.search)
const libre = q.has('monto')
const money = (n: number) => `$${n.toFixed(2).replace('.', ',')}`

// Desde el 28 nov 2026 solo se vende la botella grande (Douglas)
// y las cajas para tus eventos (un sabor, precio fijo con envío incluido) en las tres presentaciones
const CAJAS = [
  { tam: '750', id: 'caja-750', ml: '750 ml', img: 'bottle' },
  { tam: '375', id: 'caja-375', ml: '375 ml', img: 'ticket' },
  { tam: '160', id: 'caja-160', ml: '160 ml', img: 'mini' },
] as const
const SIZES = [
  { id: '750', ml: '750 ml', img: 'bottle' },
  ...CAJAS.map((c) => ({ id: c.id, ml: `Caja de ${CAJA_EVENTO.botellas[c.tam]} × ${c.ml}`, img: c.img })),
] as const
const cajaTam = ref<CajaTam>('750')
const caja = computed(() => CAJAS.find((c) => c.tam === cajaTam.value)!)
// Ahorro frente a comprar las botellas sueltas al PVP
const ahorro = (tam: CajaTam) => (precios.value?.[tam] ?? 0) * CAJA_EVENTO.botellas[tam] - CAJA_EVENTO.precio
const TAM = '750'

// Tienda
const precios = ref<Record<string, number> | null>(null)
const cant = reactive<Record<string, number>>({})
const key = (sabor: string, tam: string) => `${sabor}|${tam}`
const sabor = q.get('sabor')
if (sabor && FLAVORS.some((f) => f.id === sabor)) cant[key(sabor, '750')] = 1

function step(k: string, d: number) {
  cant[k] = Math.max(0, Math.min(99, (cant[k] || 0) + d))
}
const enTarjeta = (sabor: string) => cant[key(sabor, TAM)] || 0
const precio = (tam: string) => (tam.startsWith('caja-') ? CAJA_EVENTO.precio : (precios.value?.[tam] ?? 0))

const items = computed(() =>
  Object.entries(cant)
    .filter(([, n]) => n > 0)
    .map(([k, n]) => {
      const [s, tam] = k.split('|')
      return { sabor: s, tam, cant: n }
    }),
)
const lineas = computed(() =>
  items.value.map((it) => {
    const f = FLAVORS.find((x) => x.id === it.sabor)!
    const s = SIZES.find((x) => x.id === it.tam)!
    return { ...it, k: key(it.sabor, it.tam), f, ml: s.ml, img: f[s.img], sub: precio(it.tam) * it.cant }
  }),
)
const unidades = computed(() => items.value.reduce((t, it) => t + it.cant * (it.tam.startsWith('caja-') ? CAJA_EVENTO.botellas[it.tam.slice(5) as CajaTam] : 1), 0))
const total = computed(() => lineas.value.reduce((t, l) => t + l.sub, 0))

// Formulario
const monto = ref<number | null>(Number(q.get('monto')) || null)
const concepto = ref(q.get('concepto') ?? '')
const cliente = reactive({ nombre: '', telefono: '', email: '', direccion: '', ciudad: '' })
// Regalo: misma caja envuelta de siempre + carta escrita a mano, gratis
const esRegalo = ref(q.has('regalo'))
const regalo = reactive({ para: '', de: '', motivo: '', mensaje: '' })
// Facturación (Douglas, 28 nov 2026): consumidor final o factura con cédula/RUC
const conFactura = ref(false)
// Aceptación de términos y autorización de datos: obligatoria antes de pagar (Douglas, 1 dic 2026)
const acepta = ref(false)
const factura = reactive({ ruc: '', razon: '', email: '', direccion: '' })
const enviando = ref(false)
const error = ref('')

// Pasos: solo se dibuja el paso actual, así la validación nativa revisa solo sus campos
const PASOS = ['Botellas', 'Regalo', 'Entrega', 'Pago'] as const
const paso = ref(1)
const tituloPaso = ref<HTMLElement | null>(null)
const verPedido = ref(false)
// Dirección del cambio de paso, para que la animación se deslice hacia adelante o hacia atrás
const dir = ref<'fwd' | 'back'>('fwd')
const accion = computed(() => (paso.value === 1 ? 'Continuar al regalo' : paso.value === 2 ? 'Continuar a la entrega' : total.value ? `Ir a pagar ${money(total.value)}` : 'Ir a pagar'))

function ir(n: number) {
  error.value = ''
  dir.value = n > paso.value ? 'fwd' : 'back'
  paso.value = n
  verPedido.value = false
  window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' })
  return nextTick()
}
// El paso nuevo entra cuando termina de salir el anterior: ahí recién existe su título
const enfocar = () => {
  tituloPaso.value?.focus({ preventScroll: true })
  if (paso.value === 4) pintarCajita()
}

// Cajita de Pagos de PayPhone: el formulario de tarjeta se dibuja aquí mismo, sin salir de la web
const PP = 'https://cdn.payphonetodoesposible.com/box/v2.0/payphone-payment-box'
type Cajita = Record<string, unknown>
const cajita = ref<Cajita | null>(null)
let cargaCajita: Promise<void> | null = null
function cargarCajita() {
  cargaCajita ??= new Promise<void>((ok, mal) => {
    document.head.append(Object.assign(document.createElement('link'), { rel: 'stylesheet', href: `${PP}.css` }))
    const js = Object.assign(document.createElement('script'), { type: 'module', src: `${PP}.js` })
    js.onload = () => ok()
    js.onerror = () => {
      cargaCajita = null
      mal(new Error('No pudimos cargar el formulario de pago. Revisa tu conexión e intenta de nuevo.'))
    }
    document.head.append(js)
  })
  return cargaCajita
}
function pintarCajita() {
  const caja = document.getElementById('pp-button')
  const PPaymentButtonBox = (window as unknown as { PPaymentButtonBox?: new (c: Cajita) => { render: (id: string) => void } }).PPaymentButtonBox
  if (!caja || !cajita.value || !PPaymentButtonBox) return
  caja.replaceChildren()
  new PPaymentButtonBox(cajita.value).render('pp-button')
}

function siguiente() {
  if (!items.value.length) {
    ;(paso.value === 1 ? Promise.resolve() : ir(1)).then(() => (error.value = 'Agrega al menos una botella o una caja para continuar.'))
    return
  }
  if (paso.value < 3) ir(paso.value + 1)
  else pagar()
}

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
      body: JSON.stringify(libre ? { monto: monto.value, concepto: concepto.value, cliente } : { items: items.value, cliente, acepta: acepta.value && TERMINOS_VERSION, ...(esRegalo.value && { regalo }), ...(conFactura.value && { factura }) }),
    })
    const data = await res.json()
    if (!res.ok || !data.cajita) throw new Error(data.error || 'No pudimos iniciar el pago.')
    await cargarCajita()
    cajita.value = data.cajita
    if (libre) {
      await nextTick()
      pintarCajita()
    } else await ir(4) // la Cajita se dibuja cuando el paso 4 termina de entrar (enfocar)
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'No pudimos iniciar el pago.'
  } finally {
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
    // /pagar#eventos (desde la portada): baja directo a las cajas
    if (location.hash === '#eventos') nextTick(() => document.getElementById('eventos')?.scrollIntoView())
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
  <header class="top" :class="{ 'top--shop': !libre && !respuesta }">
    <a class="top__brand" href="/" aria-label="Maison Dorée, ir al inicio">
      <img src="/images/wordmark.png" alt="Maison Dorée" width="180" height="53" />
      <span>Ecuadorian &amp; French cream liqueur</span>
    </a>
    <p v-if="!libre && !respuesta" class="top__safe">
      <svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path fill="currentColor" d="M12 2a5 5 0 0 0-5 5v3H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2h-1V7a5 5 0 0 0-5-5Zm-3 8V7a3 3 0 1 1 6 0v3H9Z" /></svg>
      <span>Pago seguro<span class="top__pp"> con PayPhone</span></span>
    </p>
  </header>

  <!-- Respuesta de PayPhone -->
  <main v-if="respuesta" class="pay">
    <section class="card" aria-live="polite">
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
  </main>

  <!-- Cobro de monto libre -->
  <main v-else-if="libre" class="pay">
    <form class="card" aria-labelledby="pay-title" @submit.prevent="pagar">
      <p class="eyebrow">Pagos</p>
      <h1 id="pay-title" class="display title">Paga tu pedido</h1>
      <p class="sub">Pago seguro con tarjeta de crédito o débito a través de PayPhone. Precios con IVA incluido.</p>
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
      <fieldset class="fields">
        <legend>Tus datos (opcional)</legend>
        <label><span>Nombre</span><input v-model="cliente.nombre" type="text" maxlength="80" autocomplete="name" /></label>
        <label><span>Teléfono</span><input v-model="cliente.telefono" type="tel" maxlength="15" autocomplete="tel" placeholder="09…" /></label>
        <label><span>Correo</span><input v-model="cliente.email" type="email" maxlength="120" autocomplete="email" /></label>
      </fieldset>
      <p v-if="error" class="error" role="alert">{{ error }}</p>
      <div v-if="cajita" id="pp-button" class="ppbox"></div>
      <button v-else class="btn btn--solid pay__btn" type="submit" :disabled="enviando">
        {{ enviando ? 'Preparando el pago…' : monto ? `Pagar ${money(monto)}` : 'Pagar' }}
      </button>
    </form>
  </main>

  <!-- Tienda en 3 pasos -->
  <main v-else class="co">
    <form class="co__grid" aria-labelledby="co-title" @submit.prevent="siguiente">
      <div class="co__main">
        <div class="co__head">
          <h1 id="co-title" class="display co__title">Tu pedido</h1>
          <nav aria-label="Pasos de la compra">
            <ol class="steps">
              <li v-for="(p, i) in PASOS" :key="p" :class="{ 'is-done': i + 1 < paso, 'is-on': i + 1 === paso }">
                <button v-if="i + 1 < paso" type="button" class="steps__btn" @click="ir(i + 1)">
                  <span class="steps__n" aria-hidden="true">✓</span>{{ p }}<span class="sr-only"> (listo, volver a este paso)</span>
                </button>
                <span v-else class="steps__btn" :aria-current="i + 1 === paso ? 'step' : undefined">
                  <span class="steps__n" aria-hidden="true">{{ i + 1 }}</span>{{ p }}
                </span>
              </li>
            </ol>
          </nav>
        </div>

        <Transition :name="`step-${dir}`" mode="out-in" @after-enter="enfocar">
        <!-- Paso 1: botellas -->
        <section v-if="paso === 1" class="panel" aria-labelledby="paso-1">
          <header class="panel__head">
            <h2 id="paso-1" ref="tituloPaso" tabindex="-1" class="panel__title">Elige tus botellas</h2>
            <p class="panel__sub">Botella de 750 ml. Precio con IVA incluido y envío gratis.</p>
          </header>
          <p v-if="!precios" class="panel__sub">Cargando precios…</p>
          <ul v-else class="shop">
            <li v-for="f in FLAVORS" :key="f.id" class="prod" :class="{ 'prod--on': enTarjeta(f.id) }" :style="{ '--accent': f.accent }">
              <div class="prod__media">
                <img :src="f.bottle" :alt="f.name" width="215" height="900" loading="lazy" />
                <Transition name="pop">
                  <span v-if="enTarjeta(f.id)" class="prod__badge">{{ enTarjeta(f.id) }} en tu pedido</span>
                </Transition>
              </div>
              <div class="prod__body">
                <h3 class="display prod__name">{{ f.name }}</h3>
                <p class="prod__es">{{ f.es }}</p>
                <p class="prod__price">{{ money(precios[TAM]) }} <small>750 ml</small></p>
                <div class="stepper">
                  <button type="button" :aria-label="`Quitar una ${f.name}`" :disabled="!cant[key(f.id, TAM)]" @click="step(key(f.id, TAM), -1)">−</button>
                  <output :aria-label="`${f.name} en tu pedido`">
                    <span :key="cant[key(f.id, TAM)] || 0" class="bump">{{ cant[key(f.id, TAM)] || 0 }}</span>
                  </output>
                  <button type="button" :aria-label="`Agregar una ${f.name}`" @click="step(key(f.id, TAM), 1)">+</button>
                </div>
              </div>
            </li>
          </ul>

          <section id="eventos" class="evt" aria-labelledby="evt-title">
            <header class="evt__head">
              <p class="evt__kicker">Para tus eventos</p>
              <h3 id="evt-title" class="display evt__title">Cajas a {{ money(CAJA_EVENTO.precio) }}</h3>
              <p class="evt__sub">¿Fiesta, boda o reunión? Elige la presentación y el sabor. Envío incluido.</p>
            </header>
            <fieldset class="evt__sizes">
              <legend class="sr-only">Presentación de la caja</legend>
              <label v-for="c in CAJAS" :key="c.tam" class="evt__size">
                <input v-model="cajaTam" type="radio" name="caja" :value="c.tam" />
                <span class="evt__size-n">{{ CAJA_EVENTO.botellas[c.tam] }} × {{ c.ml }}</span>
                <span v-if="ahorro(c.tam) > 0" class="evt__size-save">Ahorras {{ money(ahorro(c.tam)) }}</span>
              </label>
            </fieldset>
            <ul class="evt__list">
              <li v-for="f in FLAVORS" :key="f.id" class="evt__row" :class="{ 'evt__row--on': cant[key(f.id, caja.id)] }" :style="{ '--accent': f.accent }">
                <img :src="f[caja.img]" alt="" width="215" height="900" loading="lazy" />
                <span class="evt__name">{{ f.name }}<small>{{ CAJA_EVENTO.botellas[caja.tam] }} × {{ caja.ml }} · {{ money(CAJA_EVENTO.precio) }}</small></span>
                <div class="stepper">
                  <button type="button" :aria-label="`Quitar una caja de ${f.name} ${caja.ml}`" :disabled="!cant[key(f.id, caja.id)]" @click="step(key(f.id, caja.id), -1)">−</button>
                  <output :aria-label="`Cajas de ${f.name} ${caja.ml} en tu pedido`">
                    <span :key="cant[key(f.id, caja.id)] || 0" class="bump">{{ cant[key(f.id, caja.id)] || 0 }}</span>
                  </output>
                  <button type="button" :aria-label="`Agregar una caja de ${f.name} ${caja.ml}`" @click="step(key(f.id, caja.id), 1)">+</button>
                </div>
              </li>
            </ul>
          </section>
        </section>

        <!-- Paso 2: regalo -->
        <section v-else-if="paso === 2" class="panel" aria-labelledby="paso-2">
          <header class="panel__head">
            <h2 id="paso-2" ref="tituloPaso" tabindex="-1" class="panel__title">¿Para quién es?</h2>
            <p class="panel__sub">Todas las botellas van envueltas en nuestro papel mate color vino con el cóndor de la casa.</p>
          </header>

          <fieldset class="choice">
            <legend class="sr-only">¿Es para ti o es un regalo?</legend>
            <label class="opt">
              <input v-model="esRegalo" type="radio" name="regalo" :value="false" />
              <span class="opt__t">Es para mí</span>
              <span class="opt__d">Llega envuelta, lista para abrir y servir.</span>
            </label>
            <label class="opt">
              <input v-model="esRegalo" type="radio" name="regalo" :value="true" />
              <img class="opt__img" src="/images/caja-regalo.jpg" alt="" width="1600" height="1986" />
              <span class="opt__t">Es un regalo <em>Gratis</em></span>
              <span class="opt__d">Escribimos tu carta a mano y va con la botella.</span>
            </label>
          </fieldset>

          <Transition name="grow">
          <div v-if="esRegalo" class="letter">
            <div class="fields">
              <div class="pair">
                <label>
                  <span>Para (quién recibe)</span>
                  <input v-model="regalo.para" type="text" maxlength="80" required placeholder="Ej.: María" enterkeyhint="next" />
                </label>
                <label>
                  <span>De parte de</span>
                  <input v-model="regalo.de" type="text" maxlength="80" required placeholder="Ej.: Andrés" enterkeyhint="next" />
                </label>
              </div>
              <label>
                <span>¿Qué quieres que diga la carta?</span>
                <textarea v-model="regalo.mensaje" rows="6" maxlength="600" required placeholder="Escribe tu dedicatoria, o cuéntanos la idea y nosotros la escribimos a mano."></textarea>
                <small class="count">{{ regalo.mensaje.length }}/600</small>
              </label>
            </div>

            <figure class="paper" aria-label="Vista previa de la carta">
              <span class="paper__seal" aria-hidden="true">Maison Dorée</span>
              <p class="paper__to">Para {{ regalo.para || '…' }},</p>
              <p class="paper__msg">{{ regalo.mensaje || 'Aquí va tu mensaje, escrito a mano por nuestro equipo.' }}</p>
              <p class="paper__from">Con cariño,<br />{{ regalo.de || '…' }}</p>
              <figcaption>Así la escribimos a mano</figcaption>
            </figure>
          </div>
          </Transition>
        </section>

        <!-- Paso 3: entrega -->
        <section v-else-if="paso === 3" class="panel" aria-labelledby="paso-3">
          <header class="panel__head">
            <h2 id="paso-3" ref="tituloPaso" tabindex="-1" class="panel__title">{{ esRegalo ? '¿A dónde lo enviamos?' : 'Datos de entrega' }}</h2>
            <p class="panel__sub">{{ ENTREGA }}. Te escribimos por WhatsApp para coordinar.</p>
          </header>
          <div class="fields fields--2">
            <label>
              <span>Tu nombre</span>
              <input v-model="cliente.nombre" type="text" maxlength="80" autocomplete="name" required enterkeyhint="next" />
            </label>
            <label>
              <span>Tu teléfono (WhatsApp)</span>
              <input v-model="cliente.telefono" type="tel" maxlength="15" autocomplete="tel" placeholder="09…" required enterkeyhint="next" />
            </label>
            <label class="span-2">
              <span>Tu correo (opcional)</span>
              <input v-model="cliente.email" type="email" maxlength="120" autocomplete="email" autocapitalize="none" spellcheck="false" enterkeyhint="next" />
            </label>
            <label class="span-2">
              <span>{{ esRegalo ? `Dirección de ${regalo.para || 'quien recibe'}` : 'Dirección de entrega' }}</span>
              <textarea v-model="cliente.direccion" rows="2" maxlength="200" autocomplete="street-address" required placeholder="Calle, número, referencia"></textarea>
            </label>
            <label>
              <span>Ciudad</span>
              <input v-model="cliente.ciudad" type="text" maxlength="60" autocomplete="address-level2" required enterkeyhint="done" />
            </label>
          </div>

          <fieldset class="bill">
            <legend class="bill__title">Datos de facturación</legend>
            <div class="choice">
              <label class="opt opt--sm">
                <input v-model="conFactura" type="radio" name="factura" :value="false" />
                <span class="opt__t">Consumidor final</span>
                <span class="opt__d">Sin datos en la factura.</span>
              </label>
              <label class="opt opt--sm">
                <input v-model="conFactura" type="radio" name="factura" :value="true" />
                <span class="opt__t">Factura con mis datos</span>
                <span class="opt__d">Con tu cédula o RUC.</span>
              </label>
            </div>
            <Transition name="grow">
            <div v-if="conFactura" class="fields fields--2">
              <label>
                <span>Cédula o RUC</span>
                <input v-model="factura.ruc" type="text" inputmode="numeric" pattern="\d{10}|\d{13}" maxlength="13" autocomplete="off" required placeholder="10 o 13 números" />
              </label>
              <label>
                <span>Nombre o razón social</span>
                <input v-model="factura.razon" type="text" maxlength="120" autocomplete="billing name" required />
              </label>
              <label class="span-2">
                <span>Correo para la factura</span>
                <input v-model="factura.email" type="email" maxlength="120" autocomplete="billing email" autocapitalize="none" spellcheck="false" required />
              </label>
              <label class="span-2">
                <span>Dirección de facturación</span>
                <textarea v-model="factura.direccion" rows="2" maxlength="200" autocomplete="billing street-address" required></textarea>
              </label>
            </div>
            </Transition>
          </fieldset>

          <label class="accept">
            <input v-model="acepta" type="checkbox" required />
            <span>
              Declaro ser mayor de 18 años, acepto los
              <a href="/condiciones#terminos" target="_blank" rel="noopener">términos y condiciones de compra</a>
              y autorizo a Maison Dorée a tratar mis datos personales (y los de quien recibe) para procesar, facturar y entregar mi pedido, según la
              <a href="/condiciones#privacidad" target="_blank" rel="noopener">política de privacidad</a>.
            </span>
          </label>
        </section>

        <!-- Paso 4: Cajita de Pagos de PayPhone -->
        <section v-else class="panel" aria-labelledby="paso-4">
          <header class="panel__head">
            <h2 id="paso-4" ref="tituloPaso" tabindex="-1" class="panel__title">Paga con tu tarjeta</h2>
            <p class="panel__sub">Ingresa tu tarjeta de crédito o débito en el recuadro seguro de PayPhone. El formulario dura 10 minutos.</p>
          </header>
          <div id="pp-button" class="ppbox"></div>
        </section>
        </Transition>

        <Transition name="fade">
          <p v-if="error" class="error" role="alert">{{ error }}</p>
        </Transition>

        <div class="co__nav">
          <button v-if="paso > 1" type="button" class="back" @click="ir(paso - 1)">← Volver</button>
        </div>
      </div>

      <!-- Resumen: columna fija en computadora, barra abajo en el celular -->
      <aside class="sum" :class="{ 'sum--open': verPedido, 'sum--pago': paso === 4 }" aria-labelledby="sum-title">
        <div class="sum__top">
          <h2 id="sum-title" class="sum__title">Resumen</h2>
          <button type="button" class="sum__toggle" :aria-expanded="verPedido" aria-controls="sum-detalle" @click="verPedido = !verPedido">
            {{ verPedido ? 'Ocultar' : `Ver pedido (${unidades})` }}
          </button>
        </div>

        <div id="sum-detalle" class="sum__detail">
          <p v-if="!lineas.length" class="sum__empty">Aún no has elegido botellas.</p>
          <TransitionGroup v-else name="line" tag="ul" class="sum__lines">
            <li v-for="l in lineas" :key="l.k">
              <img :src="l.img" alt="" width="40" height="80" />
              <span class="sum__name">{{ l.f.name }}<small>{{ l.ml }} · {{ l.cant }} × {{ money(precio(l.tam)) }}</small></span>
              <strong>{{ money(l.sub) }}</strong>
            </li>
          </TransitionGroup>
          <dl class="sum__rows">
            <div><dt>Envío</dt><dd class="gold">Gratis</dd></div>
            <div><dt>Envoltorio Maison Dorée</dt><dd class="gold">Incluido</dd></div>
            <Transition name="fade">
              <div v-if="paso >= 3"><dt>Factura</dt><dd>{{ conFactura ? 'Con tus datos' : 'Consumidor final' }}</dd></div>
            </Transition>
            <Transition name="fade">
              <div v-if="esRegalo"><dt>Carta escrita a mano</dt><dd class="gold">Gratis</dd></div>
            </Transition>
          </dl>
        </div>

        <div class="sum__total">
          <span>Total <small>IVA incluido</small></span>
          <strong :key="total" class="bump">{{ money(total) }}</strong>
        </div>
        <button v-if="paso < 4" class="btn btn--solid sum__btn" type="submit" :disabled="enviando">
          <Transition name="fade" mode="out-in">
            <span :key="enviando ? 'env' : accion">{{ enviando ? 'Preparando el pago…' : accion }}</span>
          </Transition>
        </button>
        <p v-else class="sum__hint">Completa el pago en el recuadro de PayPhone.</p>
        <ul class="sum__perks">
          <li>{{ ENVIO }}</li>
          <li>Tarjeta de crédito o débito por PayPhone</li>
        </ul>
      </aside>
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

.top--shop {
  justify-content: space-between;
  align-items: center;
  gap: 16px;
  max-width: 1240px;
  margin: 0 auto;
}

.top__brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.top__brand img {
  width: clamp(110px, 12vw, 160px);
  height: auto;
}

.top__brand span {
  font-family: var(--font-ecuadorian);
  font-size: 0.8rem;
  white-space: nowrap;
}

.top__safe {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 0;
  font-size: 0.78rem;
  letter-spacing: 0.06em;
  color: var(--cream-dim);
}

.top__safe svg {
  color: var(--gold);
}

/* ---------- Tienda ---------- */
.co {
  padding: clamp(24px, 5vh, 48px) var(--gutter) 0;
}

.co__grid {
  display: flex;
  flex-direction: column;
  gap: 32px;
  max-width: 1240px;
  margin: 0 auto;
}

.co__main {
  display: flex;
  flex-direction: column;
  gap: 28px;
  min-width: 0;
}

.co__head {
  display: flex;
  flex-wrap: wrap;
  align-items: flex-end;
  justify-content: space-between;
  gap: 18px 32px;
}

.co__title {
  font-size: clamp(2.2rem, 6vw, 3.6rem);
}

.steps {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.steps__btn {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 0 14px 0 6px;
  border: 1px solid var(--cream-faint);
  border-radius: 999px;
  background: transparent;
  color: var(--cream-dim);
  font: inherit;
  font-size: 0.78rem;
  letter-spacing: 0.08em;
}

.steps__n {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  border: 1px solid var(--cream-faint);
  font-size: 0.75rem;
}

.is-on .steps__btn {
  border-color: var(--gold);
  color: var(--cream);
}

.is-on .steps__n {
  border-color: var(--gold);
  background: var(--gold);
  color: var(--wine-900);
  font-weight: 600;
}

.is-done .steps__btn {
  cursor: pointer;
  color: var(--cream);
}

.is-done .steps__n {
  border-color: var(--gold);
  color: var(--gold);
}

.is-done .steps__btn:hover {
  border-color: var(--cream);
}

.panel {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.panel__head {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.panel__title {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 400;
  font-size: clamp(1.5rem, 3.4vw, 2rem);
  outline: none;
}

.panel__sub {
  margin: 0;
  color: var(--cream-dim);
  font-size: 0.95rem;
  text-wrap: pretty;
}

/* Paso 1: tarjetas de sabor */
.shop {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 330px), 1fr));
  gap: 16px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.prod {
  display: flex;
  flex-direction: column;
  overflow: hidden;
  border: 1px solid var(--cream-faint);
  border-radius: 22px;
  background: linear-gradient(180deg, rgba(244, 233, 216, 0.05), transparent 60%);
  transition: border-color 0.3s var(--ease-out);
}

.prod--on {
  border-color: color-mix(in srgb, var(--accent) 70%, transparent);
}

.prod__media {
  position: relative;
  display: grid;
  place-items: center;
  height: 230px;
  background: radial-gradient(60% 70% at 50% 80%, color-mix(in srgb, var(--accent) 34%, transparent), transparent 70%);
}

.prod__media img {
  width: auto;
  height: 200px;
  filter: drop-shadow(0 18px 22px rgba(0, 0, 0, 0.45));
}

.prod__badge {
  position: absolute;
  top: 12px;
  left: 12px;
  padding: 5px 10px;
  border-radius: 999px;
  background: var(--gold);
  color: var(--wine-900);
  font-size: 0.68rem;
  font-weight: 600;
  letter-spacing: 0.06em;
}

.prod__body {
  display: flex;
  flex-direction: column;
  gap: 14px;
  padding: 4px 18px 18px;
}

.prod__name {
  font-size: 1.25rem;
}

.prod__es {
  margin: -8px 0 0;
  font-family: var(--font-script);
  font-size: 1.5rem;
  line-height: 1;
  color: var(--gold);
}

.prod__price {
  margin: 0;
  font-size: 1.15rem;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.prod__price small {
  margin-left: 6px;
  font-size: 0.75rem;
  font-weight: 400;
  color: var(--cream-dim);
}

.stepper {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px;
  border: 1px solid var(--cream-faint);
  border-radius: 999px;
}

.stepper button {
  width: 44px;
  height: 44px;
  border: 0;
  border-radius: 50%;
  background: rgba(244, 233, 216, 0.08);
  color: var(--cream);
  font-size: 1.2rem;
}

.stepper button:last-child {
  background: var(--cream);
  color: var(--wine-800);
}

.stepper button:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

.stepper output {
  font-size: 1.05rem;
  font-variant-numeric: tabular-nums;
}

.stepper button:focus-visible {
  outline: 2px solid var(--gold);
  outline-offset: 2px;
}

/* Paso 1: caja para tus eventos */
.evt {
  display: flex;
  flex-direction: column;
  gap: 18px;
  margin-top: 12px;
  padding: clamp(20px, 4vw, 32px);
  border: 1px solid rgba(201, 162, 74, 0.4);
  border-radius: 22px;
  background: radial-gradient(80% 100% at 100% 0%, rgba(201, 162, 74, 0.14), transparent 60%);
  scroll-margin-top: 24px;
}

.evt__head {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.evt__kicker {
  margin: 0;
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--gold);
}

/* Presentación de la caja: tres pastillas, la elegida en dorado */
.evt__sizes {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  border: 0;
}

.evt__size {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 10px 16px;
  border: 1px solid var(--cream-faint);
  border-radius: 14px;
  cursor: pointer;
  transition: border-color 0.25s, background-color 0.25s;
}

.evt__size input {
  position: absolute;
  opacity: 0;
}

.evt__size:has(input:checked) {
  border-color: var(--gold);
  background: var(--gold);
  color: var(--wine-900);
}

.evt__size:has(input:focus-visible) {
  outline: 2px solid var(--gold);
  outline-offset: 2px;
}

.evt__size-n {
  font-size: 0.85rem;
  font-weight: 600;
}

.evt__size-save {
  font-size: 0.68rem;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  opacity: 0.8;
}

.evt__title {
  font-size: clamp(1.4rem, 3vw, 1.9rem);
}

.evt__sub {
  margin: 0;
  color: var(--cream-dim);
  font-size: 0.95rem;
  text-wrap: pretty;
}

.evt__list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 300px), 1fr));
  gap: 10px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.evt__row {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 8px 8px 12px;
  border: 1px solid var(--cream-faint);
  border-radius: 16px;
  transition: border-color 0.3s var(--ease-out);
}

.evt__row--on {
  border-color: color-mix(in srgb, var(--accent) 70%, transparent);
}

.evt__row img {
  width: auto;
  height: 64px;
  filter: drop-shadow(0 6px 8px rgba(0, 0, 0, 0.4));
}

.evt__name {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  font-family: var(--font-display);
  font-size: 1rem;
}

.evt__name small {
  font-family: var(--font-sans);
  font-size: 0.75rem;
  color: var(--cream-dim);
}

.evt__row .stepper {
  gap: 6px;
}

/* Paso 3: aceptación de términos */
.accept {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 16px 18px;
  border: 1px solid var(--cream-faint);
  border-radius: 16px;
  font-size: 0.85rem;
  line-height: 1.6;
  color: var(--cream-dim);
  cursor: pointer;
}

.accept:has(input:checked) {
  border-color: var(--gold);
}

.accept input {
  flex-shrink: 0;
  width: 20px;
  height: 20px;
  margin: 2px 0 0;
  accent-color: var(--gold);
}

.accept a {
  color: var(--cream);
  text-decoration: underline;
  text-underline-offset: 3px;
}

/* Paso 3: facturación */
.bill {
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin: 8px 0 0;
  padding: 0;
  border: 0;
}

.bill__title {
  margin-bottom: 14px;
  font-family: var(--font-display);
  font-size: 1.25rem;
}

.opt--sm {
  min-height: 0;
}

/* Paso 2: regalo */
.choice {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(100%, 240px), 1fr));
  gap: 14px;
  margin: 0;
  padding: 0;
  border: 0;
}

.opt {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 120px;
  padding: 20px 20px 20px 56px;
  border: 1px solid var(--cream-faint);
  border-radius: 18px;
  cursor: pointer;
  transition: border-color 0.25s, background-color 0.25s;
}

.opt input {
  position: absolute;
  top: 22px;
  left: 20px;
  width: 20px;
  height: 20px;
  margin: 0;
  accent-color: var(--gold);
}

.opt:has(input:checked) {
  border-color: var(--gold);
  background: rgba(201, 162, 74, 0.08);
}

.opt__img {
  position: absolute;
  top: 14px;
  right: 14px;
  width: 54px;
  height: 68px;
  object-fit: cover;
  border-radius: 30px 30px 8px 8px;
}

.opt__t {
  padding-right: 64px;
  font-family: var(--font-display);
  font-size: 1.2rem;
}

.opt__t em {
  margin-left: 6px;
  padding: 3px 8px;
  border-radius: 999px;
  background: var(--gold);
  color: var(--wine-900);
  font-family: var(--font-sans);
  font-size: 0.62rem;
  font-style: normal;
  font-weight: 600;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  vertical-align: middle;
}

.opt__d {
  padding-right: 64px;
  font-size: 0.88rem;
  color: var(--cream-dim);
}

.letter {
  display: flex;
  flex-wrap: wrap;
  gap: 24px;
}

.letter > .fields {
  flex: 1 1 320px;
}

.paper {
  position: relative;
  flex: 1 1 280px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  margin: 0;
  padding: 36px 30px 28px;
  border-radius: 6px;
  background: #f6ecdb;
  color: #3a0805;
  box-shadow: 0 30px 60px -20px rgba(0, 0, 0, 0.6);
  rotate: -1deg;
}

.paper__seal {
  position: absolute;
  top: -12px;
  right: 22px;
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--wine-600);
  color: var(--cream);
  font-size: 0.62rem;
  font-weight: 600;
  letter-spacing: 0.18em;
  text-transform: uppercase;
}

.paper p {
  margin: 0;
  font-family: var(--font-script);
  font-size: 1.85rem;
  line-height: 1.05;
  overflow-wrap: anywhere;
  white-space: pre-line;
}

.paper__msg {
  min-height: 4em;
}

.paper__from {
  align-self: flex-end;
  text-align: right;
}

.paper figcaption {
  margin-top: auto;
  padding-top: 12px;
  border-top: 1px dashed rgba(58, 8, 5, 0.25);
  font-size: 0.66rem;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: rgba(58, 8, 5, 0.6);
}

/* Campos */
.fields {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 100%;
  margin: 0;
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

.fields--2 {
  display: grid;
  grid-template-columns: 1fr;
}

@media (min-width: 640px) {
  .fields--2 {
    grid-template-columns: 1fr 1fr;
  }
}

.span-2 {
  grid-column: 1 / -1;
}

.pair {
  display: flex;
  flex-wrap: wrap;
  gap: 16px 14px;
}

.pair label {
  flex: 1 1 200px;
}

.fields input,
.fields select,
.fields textarea {
  min-height: 50px;
  padding: 12px 14px;
  border: 1px solid rgba(244, 233, 216, 0.26);
  border-radius: 12px;
  background: rgba(244, 233, 216, 0.05);
  color: var(--cream);
  font: inherit;
  font-size: max(1rem, 1em);
  letter-spacing: normal;
  transition: border-color 0.2s;
}

.fields input:hover,
.fields select:hover,
.fields textarea:hover {
  border-color: rgba(244, 233, 216, 0.45);
}

.fields select option {
  background: var(--wine-800);
}

.fields textarea {
  resize: vertical;
}

.fields :is(input, select, textarea):focus-visible {
  outline: 2px solid var(--gold);
  outline-offset: 1px;
  border-color: transparent;
}

.fields :is(input, select, textarea):user-invalid {
  border-color: #f2a48f;
}

.count {
  align-self: flex-end;
  font-size: 0.72rem;
  font-variant-numeric: tabular-nums;
}

.error {
  margin: 0;
  padding: 12px 16px;
  border-radius: 12px;
  background: rgba(242, 164, 143, 0.12);
  color: #f6bfae;
  font-size: 0.9rem;
}

.co__nav:empty {
  display: none;
}

.back {
  min-height: 44px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--cream-dim);
  font: inherit;
  font-size: 0.85rem;
  letter-spacing: 0.08em;
  text-decoration: underline;
  text-underline-offset: 5px;
  cursor: pointer;
}

.back:hover {
  color: var(--cream);
}

/* Resumen */
.sum {
  position: sticky;
  bottom: 0;
  z-index: 5;
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 12px;
  margin: 0 calc(var(--gutter) * -1);
  padding: 10px var(--gutter) max(10px, env(safe-area-inset-bottom, 0px));
  border-top: 1px solid var(--cream-faint);
  background: color-mix(in srgb, var(--wine-950) 92%, transparent);
  backdrop-filter: blur(14px);
}

.sum__detail,
.sum__btn,
.sum__perks {
  flex-basis: 100%;
}

/* en el celular el título sobra: queda para lectores de pantalla */
.sum__title {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

/* al pagar, la barra deja de flotar para no tapar el recuadro de PayPhone */
.sum--pago {
  position: static;
}

.sum--pago .sum__hint {
  display: none;
}

.sum__top {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.sum__title {
  margin: 0;
  font-size: 0.75rem;
  font-weight: 600;
  letter-spacing: 0.28em;
  text-transform: uppercase;
  color: var(--gold);
}

.sum__toggle {
  min-height: 36px;
  padding: 0;
  border: 0;
  background: none;
  color: var(--cream-dim);
  font: inherit;
  font-size: 0.8rem;
  text-decoration: underline;
  text-underline-offset: 4px;
  cursor: pointer;
}

.sum__detail {
  display: none;
  flex-direction: column;
  gap: 14px;
  max-height: 45svh;
  overflow-y: auto;
  overscroll-behavior: contain;
  opacity: 0;
  transition:
    display 0.3s,
    opacity 0.3s var(--ease-out),
    translate 0.35s var(--ease-out);
  transition-behavior: allow-discrete;

  @media (prefers-reduced-motion: no-preference) {
    translate: 0 14px;
  }
}

.sum--open .sum__detail {
  display: flex;
  opacity: 1;
  translate: 0;
}

@starting-style {
  .sum--open .sum__detail {
    opacity: 0;

    @media (prefers-reduced-motion: no-preference) {
      translate: 0 14px;
    }
  }
}

.sum__empty {
  margin: 0;
  font-size: 0.9rem;
  color: var(--cream-dim);
}

.sum__lines {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.sum__lines li {
  display: flex;
  align-items: center;
  gap: 12px;
}

.sum__lines img {
  flex: none;
  width: 26px;
  height: 56px;
  object-fit: contain;
}

.sum__name {
  display: flex;
  flex: 1;
  flex-direction: column;
  font-size: 0.9rem;
}

.sum__name small {
  font-size: 0.75rem;
  color: var(--cream-dim);
}

.sum__lines strong,
.sum__total strong {
  font-variant-numeric: tabular-nums;
}

.sum__rows {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding-top: 12px;
  border-top: 1px solid var(--cream-faint);
  font-size: 0.85rem;
}

.sum__rows div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.sum__rows dt {
  color: var(--cream-dim);
}

.sum__rows dd {
  margin: 0;
}

.gold {
  color: var(--gold);
}

.sum__total {
  order: -1;
  flex: 1;
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 12px;
}

.sum__total span {
  font-size: 0.95rem;
}

.sum__total small {
  margin-left: 6px;
  font-size: 0.72rem;
  color: var(--cream-dim);
}

.sum__total strong {
  font-family: var(--font-display);
  font-size: 1.35rem;
  font-weight: 400;
}

.sum__btn {
  width: 100%;
  padding: 0 20px;
}

.sum__btn:disabled {
  opacity: 0.6;
  cursor: progress;
}

.sum__perks {
  display: none;
  flex-direction: column;
  gap: 6px;
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 0.8rem;
  color: var(--cream-dim);
}

.sum__perks li::before {
  content: '✦';
  margin-right: 10px;
  color: var(--gold);
  font-size: 0.7rem;
}

@media (min-width: 960px) {
  .co__grid {
    flex-direction: row;
    align-items: flex-start;
    gap: 48px;
  }

  .co__main {
    flex: 1;
  }

  .sum {
    position: sticky;
    top: 24px;
    bottom: auto;
    flex: 0 0 360px;
    flex-direction: column;
    align-items: stretch;
    gap: 14px;
    margin: 0;
    padding: 26px;
    border: 1px solid var(--cream-faint);
    border-radius: 24px;
    background: linear-gradient(180deg, rgba(244, 233, 216, 0.06), rgba(244, 233, 216, 0.02));
    backdrop-filter: none;
  }

  .sum__toggle {
    display: none;
  }

  .sum__title {
    position: static;
    width: auto;
    height: auto;
    overflow: visible;
    clip-path: none;
  }

  .sum__total {
    order: 0;
    flex: none;
  }

  .sum__total strong {
    font-size: 1.7rem;
  }

  .sum--pago .sum__hint {
    display: block;
  }

  .sum__detail,
  .sum__perks {
    display: flex;
  }

  .sum__detail {
    max-height: none;
    opacity: 1;
    translate: 0;
  }
}

/* ---------- Monto libre y respuesta ---------- */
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

.pay__btn {
  width: 100%;
  margin-top: 8px;
}

.pay__btn:disabled {
  opacity: 0.6;
  cursor: progress;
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
  padding: 48px var(--gutter) 40px;
  text-align: center;
  font-size: 0.78rem;
  color: var(--cream-dim);
}

@media (max-width: 520px) {
  .top__pp {
    display: none;
  }

  .co__head nav {
    width: 100%;
  }

  .steps {
    flex-wrap: nowrap;
    width: 100%;
  }

  .steps li {
    flex: 1;
  }

  .steps__btn {
    justify-content: center;
    width: 100%;
    padding: 0 8px 0 4px;
    font-size: 0.72rem;
    letter-spacing: 0.04em;
  }
}

/* ---------- Transiciones ---------- */
/* Todo se desvanece siempre; el movimiento solo si la persona no pidió reducirlo */
.steps__btn,
.steps__n {
  transition:
    background-color 0.35s var(--ease-out),
    border-color 0.35s var(--ease-out),
    color 0.35s var(--ease-out);
}

.step-fwd-enter-active,
.step-back-enter-active {
  transition:
    opacity 0.4s var(--ease-out),
    translate 0.5s var(--ease-out);
}

.step-fwd-leave-active,
.step-back-leave-active {
  transition:
    opacity 0.18s ease-in,
    translate 0.18s ease-in;
}

.step-fwd-enter-from,
.step-fwd-leave-to,
.step-back-enter-from,
.step-back-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: no-preference) {
  .step-fwd-enter-from,
  .step-back-leave-to {
    translate: 48px 0;
  }

  .step-fwd-leave-to,
  .step-back-enter-from {
    translate: -48px 0;
  }
}

.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.25s var(--ease-out);
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}

.pop-enter-active {
  transition:
    opacity 0.25s var(--ease-out),
    scale 0.45s cubic-bezier(0.34, 1.56, 0.64, 1);
}

.pop-leave-active {
  transition:
    opacity 0.15s ease-in,
    scale 0.15s ease-in;
}

.pop-enter-from,
.pop-leave-to {
  opacity: 0;

  @media (prefers-reduced-motion: no-preference) {
    scale: 0.4;
  }
}

/* Contadores: cada número nuevo se monta con su propia animación, nunca queda vacío */
.bump {
  display: inline-block;

  @media (prefers-reduced-motion: no-preference) {
    animation: bump 0.28s var(--ease-out);
  }
}

@keyframes bump {
  from {
    opacity: 0.2;
    translate: 0 35%;
  }
}

.grow-enter-active {
  transition:
    opacity 0.45s var(--ease-out),
    translate 0.55s var(--ease-out);
}

.grow-leave-active {
  transition:
    opacity 0.2s ease-in,
    translate 0.2s ease-in;
}

.grow-enter-from,
.grow-leave-to {
  opacity: 0;

  @media (prefers-reduced-motion: no-preference) {
    translate: 0 -16px;
  }
}

/* La carta cae sobre la mesa un instante después del formulario */
@media (prefers-reduced-motion: no-preference) {
  .grow-enter-active .paper {
    transition:
      rotate 0.7s cubic-bezier(0.34, 1.4, 0.64, 1) 0.12s,
      translate 0.7s var(--ease-out) 0.12s;
  }

  .grow-enter-from .paper {
    rotate: 4deg;
    translate: 0 24px;
  }
}

.line-enter-active,
.line-leave-active,
.line-move {
  transition:
    opacity 0.3s var(--ease-out),
    translate 0.4s var(--ease-out);
}

.line-leave-active {
  position: absolute;
  width: 100%;
}

.line-enter-from,
.line-leave-to {
  opacity: 0;

  @media (prefers-reduced-motion: no-preference) {
    translate: 24px 0;
  }
}

.sum__lines {
  position: relative;
}

/* Botella que se levanta un poco cuando ya está en el pedido */
.prod__media img {
  transition: translate 0.5s var(--ease-out), scale 0.5s var(--ease-out);
}

@media (prefers-reduced-motion: no-preference) {
  .prod--on .prod__media img {
    translate: 0 -6px;
    scale: 1.04;
  }

  .stepper button:not(:disabled):active,
  .opt:active {
    scale: 0.97;
  }

  .stepper button,
  .opt {
    transition:
      border-color 0.25s,
      background-color 0.25s,
      scale 0.15s var(--ease-out);
  }
}

.paper p {
  transition: color 0.3s;
}

/* Cajita de PayPhone: fondo claro para que su formulario se lea bien sobre el vino */
.ppbox {
  min-height: 420px;
  width: 100%;
  padding: clamp(12px, 3vw, 24px);
  border-radius: 20px;
  background: #fdfaf4;
  color: #1c0302;
  color-scheme: light;
}

.sum__hint {
  margin: 0;
  font-size: 0.85rem;
  text-align: center;
  color: var(--gold);
}
</style>
