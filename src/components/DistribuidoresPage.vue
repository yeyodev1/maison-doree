<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive } from 'vue'
import { CAJA, WHATSAPP } from '../data'

// Vista para distribuidores (/distribuidores). Douglas, 28 nov 2026: al por mayor se vende por caja,
// mínimo una caja. Caja de 12 × 750 ml, de 24 × 375 ml y de 48 × 160 ml; todas a $180.
// Precio por caja y PVP por botella se editan en /admin › Precios (estos valores son por si la API no responde)
type SizeId = '750' | '375' | '160'
const mayorista = reactive<Record<SizeId, number>>({ '750': 180, '375': 180, '160': 180 })
const pvp = reactive<Record<SizeId, number>>({ '750': 25, '375': 10, '160': 5 })
// alto: la caja de 750 es la alta; las de botellas pequeñas son la mitad de alto y más anchas
const BASE = [
  { id: '750', ml: '750 ml', label: 'Botella grande', unidades: CAJA['750'], w: 220, h: 190 },
  { id: '375', ml: '375 ml', label: 'Media', unidades: CAJA['375'], w: 250, h: 95 },
  { id: '160', ml: '160 ml', label: 'Mini', unidades: CAJA['160'], w: 250, h: 95 },
] as const
const SIZES = computed(() =>
  BASE.map((s) => {
    const venta = s.unidades * pvp[s.id]
    return { ...s, caja: mayorista[s.id], unidad: mayorista[s.id] / s.unidades, pvp: pvp[s.id], venta, ganancia: venta - mayorista[s.id] }
  }),
)

const money = (n: number) => `$${n.toFixed(2).replace('.', ',')}`

// Calculadora de pedido
const qty = reactive<Record<SizeId, number>>({ '750': 0, '375': 0, '160': 0 })

function step(id: SizeId, d: number) {
  qty[id] = Math.max(0, Math.min(999, (qty[id] || 0) + d))
}

function clean(id: SizeId) {
  const n = Math.floor(Number(qty[id]))
  qty[id] = Number.isFinite(n) ? Math.max(0, Math.min(999, n)) : 0
}

const totals = computed(() => {
  let units = 0
  let cost = 0
  let sale = 0
  for (const s of SIZES.value) {
    const n = qty[s.id] || 0
    units += n
    cost += n * s.caja
    sale += n * s.venta
  }
  return { units, cost, sale, profit: sale - cost }
})

const order = computed(() => {
  const lines = SIZES.value
    .filter((s) => qty[s.id] > 0)
    .map((s) => `• ${qty[s.id]} ${qty[s.id] === 1 ? 'caja' : 'cajas'} de ${s.unidades} × ${s.ml} (${money(s.caja)} c/caja)`)
  const text = lines.length
    ? `Hola Maison Dorée, soy distribuidor y quiero hacer un pedido:\n${lines.join('\n')}\nTotal mayorista: ${money(totals.value.cost)}\nSabores: `
    : 'Hola Maison Dorée, soy distribuidor y quiero información para hacer un pedido.'
  return `${WHATSAPP}?text=${encodeURIComponent(text)}`
})

// Que no aparezca en buscadores
let robots: HTMLMetaElement | null = null
const prevTitle = document.title
onMounted(() => {
  fetch('/api/precios?tipo=mayorista').then((r) => r.json()).then((p) => Object.assign(mayorista, p)).catch(() => {})
  fetch('/api/precios').then((r) => r.json()).then((p) => Object.assign(pvp, p)).catch(() => {})
  document.title = 'Distribuidores — Maison Dorée'
  robots = document.createElement('meta')
  robots.name = 'robots'
  robots.content = 'noindex, nofollow'
  document.head.appendChild(robots)
})
onBeforeUnmount(() => {
  document.title = prevTitle
  robots?.remove()
})
</script>

<template>
  <!-- Fondo claro (pedido de Douglas): se invierten los colores de la marca solo en esta vista -->
  <div class="claro">
  <header class="top">
    <a class="top__brand" href="/" aria-label="Maison Dorée, ir al inicio">
      <span class="top__wordmark" role="img" aria-label="Maison Dorée"></span>
      <span>Ecuadorian &amp; French cream liqueur</span>
    </a>
  </header>

  <main class="prov">
    <section class="intro" aria-labelledby="prov-title">
      <p v-reveal class="eyebrow">Distribuidores</p>
      <h1 id="prov-title" v-reveal:120 class="display intro__title">Lista de precios</h1>
      <p v-reveal:220 class="intro__sub">
        Al por mayor vendemos por caja. <strong>Pedido mínimo: una caja de {{ money(SIZES[0].caja) }}.</strong> Cualquier sabor tiene el mismo precio.
      </p>
    </section>

    <ul class="sizes">
      <li v-for="(s, i) in SIZES" :key="s.id" v-reveal class="size" :style="{ '--reveal-delay': `${300 + i * 120}ms` }">
        <div class="size__stage">
          <!-- Caja de cartón en el vino de la marca con el cóndor -->
          <div class="box" :style="{ '--w': `${s.w}px`, '--h': `${s.h}px` }" role="img" :aria-label="`Caja de ${s.unidades} botellas de ${s.ml}`">
            <span class="box__top" aria-hidden="true"></span>
            <span class="box__side" aria-hidden="true"></span>
            <span class="box__front" aria-hidden="true">
              <span class="box__logo"></span>
            </span>
            <span class="box__count" aria-hidden="true">× {{ s.unidades }}</span>
          </div>
        </div>

        <div class="size__body">
          <p class="size__ml">Caja de {{ s.unidades }} <span>· {{ s.ml }} · {{ s.label }}</span></p>

          <div class="price">
            <span class="price__tag">Precio por caja</span>
            <span class="price__value">{{ money(s.caja) }}</span>
            <span class="price__note">Incluye IVA · sale a {{ money(s.unidad) }} por botella</span>
          </div>

          <dl class="size__facts">
            <div>
              <dt>Vendes la caja en</dt>
              <dd>{{ money(s.venta) }} <small>a {{ money(s.pvp) }} c/u</small></dd>
            </div>
            <div>
              <dt>Tu ganancia</dt>
              <dd>
                {{ money(s.ganancia) }}
                <small v-if="s.venta">{{ Math.round((s.ganancia / s.venta) * 100) }}%</small>
              </dd>
            </div>
          </dl>
        </div>
      </li>
    </ul>

    <section v-reveal class="calc" aria-labelledby="calc-title">
      <header class="calc__head">
        <p class="eyebrow">Calcula tu pedido</p>
        <h2 id="calc-title" class="display calc__title">¿Cuánto ganas?</h2>
      </header>

      <div class="calc__rows">
        <div v-for="s in SIZES" :key="s.id" class="row">
          <label class="row__label" :for="`q-${s.id}`">
            Cajas de {{ s.unidades }} × {{ s.ml }}
            <span>{{ money(s.caja) }} c/caja</span>
          </label>
          <div class="stepper">
            <button type="button" :aria-label="`Quitar una caja de ${s.ml}`" @click="step(s.id, -1)">−</button>
            <input
              :id="`q-${s.id}`"
              v-model.number="qty[s.id]"
              type="number"
              inputmode="numeric"
              min="0"
              max="999"
              @blur="clean(s.id)"
            />
            <button type="button" :aria-label="`Agregar una caja de ${s.ml}`" @click="step(s.id, 1)">+</button>
          </div>
          <span class="row__sub">{{ money((qty[s.id] || 0) * s.caja) }}</span>
        </div>
      </div>

      <dl class="calc__totals" aria-live="polite">
        <div>
          <dt>Inviertes</dt>
          <dd>{{ money(totals.cost) }}</dd>
        </div>
        <div>
          <dt>Vendes a PVP</dt>
          <dd>{{ money(totals.sale) }}</dd>
        </div>
        <div class="calc__profit">
          <dt>Ganas</dt>
          <dd>{{ money(totals.profit) }}</dd>
        </div>
      </dl>

      <div class="calc__cta">
        <a class="btn btn--solid" :href="order" target="_blank" rel="noopener">
          {{ totals.units ? 'Enviar pedido por WhatsApp' : 'Escríbenos por WhatsApp' }}
        </a>
        <p>Te confirmamos disponibilidad, sabores y entrega.</p>
      </div>
    </section>
  </main>

  <footer class="bottom">
    <p>Precios para distribuidores. Pueden cambiar sin previo aviso y se confirman en cada pedido.</p>
    <p>Bebe con moderación. Prohibida su venta a menores de 18 años.</p>
  </footer>
  </div>
</template>

<style scoped>
.claro {
  --wine-950: #fbf6ee;
  --wine-900: #f7efe2;
  --wine-800: #fdfaf4;
  --cream: #2a0604;
  --cream-dim: rgba(42, 6, 4, 0.7);
  --cream-faint: rgba(42, 6, 4, 0.14);
  --gold: #8f6a1f;
  min-height: 100svh;
  background: #fdfaf4;
  color: var(--cream);
  color-scheme: light;
}

.claro ::selection {
  background: var(--wine-700);
  color: #f4e9d8;
}

/* El wordmark es una imagen clara: se usa como máscara y se pinta en vino */
.top__wordmark {
  display: block;
  width: clamp(120px, 12vw, 170px);
  aspect-ratio: 180 / 53;
  background: var(--wine-700);
  mask: url('/images/wordmark.png') center / contain no-repeat;
}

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

.top__brand span {
  font-family: var(--font-ecuadorian);
  font-size: 0.8rem;
  white-space: nowrap;
}

.prov {
  max-width: 1200px;
  margin: 0 auto;
  padding: clamp(48px, 8vh, 88px) 16px clamp(88px, 12vh, 120px);
}

.intro {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  text-align: center;
}

.intro .eyebrow,
.calc .eyebrow {
  margin: 0;
}

.intro__title {
  font-size: clamp(2.4rem, 8vw, 4.6rem);
}

.intro__sub {
  max-width: 520px;
  margin: 0;
  font-size: 1.05rem;
  color: var(--cream-dim);
  text-wrap: balance;
}

.intro__sub strong {
  color: var(--cream);
  font-weight: 600;
}

/* Selector de sabor (solo cambia la foto) */
.sizes {
  display: grid;
  grid-template-columns: 1fr;
  gap: 20px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.size {
  display: grid;
  grid-template-columns: 1fr;
  align-items: start;
  gap: 18px;
  padding: 24px 20px;
  text-align: center;
  border: 1px solid var(--cream-faint);
  border-radius: 20px;
  background: linear-gradient(180deg, rgba(42, 6, 4, 0.03), transparent);
}

.size__stage {
  display: flex;
  align-items: flex-end;
  justify-content: center;
  height: 230px;
  padding-bottom: 18px;
}

/* Caja en 3D simple: frente, tapa y costado en el vino de la marca */
.box {
  --d: 34px; /* profundidad visible */
  position: relative;
  width: var(--w);
  height: var(--h);
  margin-right: var(--d);
  filter: drop-shadow(0 22px 22px rgba(42, 6, 4, 0.28));
  transition: translate 0.6s var(--ease-out);
}

.box__front {
  position: absolute;
  inset: 0;
  display: grid;
  place-items: center;
  border-radius: 4px;
  background:
    linear-gradient(90deg, rgba(255, 255, 255, 0.06), transparent 40%),
    linear-gradient(180deg, #6a1812, #4a0c08);
  box-shadow: inset 0 0 0 1px rgba(0, 0, 0, 0.18);
}

/* Cinta de embalaje que baja por el centro de la tapa */
.box__front::before {
  content: '';
  position: absolute;
  top: 0;
  left: 50%;
  width: 18%;
  height: 14%;
  translate: -50% 0;
  background: rgba(244, 233, 216, 0.12);
}

.box__top {
  position: absolute;
  left: 0;
  bottom: 100%;
  width: 100%;
  height: var(--d);
  background: linear-gradient(180deg, #8a2a20, #742018);
  transform-origin: 0 100%;
  transform: skewX(-45deg);
  translate: calc(var(--d) * 0) 0;
  border-radius: 4px 4px 0 0;
}

.box__top::after {
  content: '';
  position: absolute;
  inset: 0 41%;
  background: rgba(244, 233, 216, 0.14);
}

.box__side {
  position: absolute;
  top: 0;
  left: 100%;
  width: var(--d);
  height: 100%;
  background: linear-gradient(90deg, #3e0906, #2c0604);
  transform-origin: 0 0;
  transform: skewY(-45deg);
}

.box__logo {
  width: min(46%, calc(var(--h) * 0.62));
  aspect-ratio: 295 / 370;
  background: #f4e9d8;
  -webkit-mask: url('/images/logo.png') center / contain no-repeat;
  mask: url('/images/logo.png') center / contain no-repeat;
  opacity: 0.95;
}

.box__count {
  position: absolute;
  right: -10px;
  bottom: -12px;
  padding: 6px 12px;
  border-radius: 999px;
  background: var(--gold);
  color: #fdfaf4;
  font-size: 0.8rem;
  font-weight: 700;
  letter-spacing: 0.04em;
  box-shadow: 0 6px 14px rgba(42, 6, 4, 0.2);
}

@media (hover: hover) and (prefers-reduced-motion: no-preference) {
  .size:hover .box {
    translate: 0 -8px;
  }
}

.size__body {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 14px;
}

.size__facts {
  width: 100%;
}

.size__ml {
  margin: 0;
  font-family: var(--font-display);
  font-size: 1.5rem;
  line-height: 1;
  text-transform: uppercase;
}

.size__ml span {
  font-family: var(--font-sans);
  font-size: 0.7rem;
  letter-spacing: 0.24em;
  color: var(--cream-dim);
}

.price {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.price__tag,
.size__facts dt,
.calc__totals dt {
  font-size: 0.66rem;
  font-weight: 500;
  letter-spacing: 0.22em;
  text-transform: uppercase;
  color: var(--cream-dim);
}

.price__value {
  font-family: var(--font-display);
  font-size: clamp(2.4rem, 9vw, 3.4rem);
  line-height: 1;
  color: var(--gold);
}

.price__note {
  font-size: 0.78rem;
  color: var(--cream-dim);
}

.size__facts {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
  margin: 0;
  padding-top: 14px;
  border-top: 1px solid var(--cream-faint);
}

.size__facts dd {
  margin: 4px 0 0;
  font-size: 1.15rem;
  font-weight: 600;
}

.size__facts small {
  margin-left: 4px;
  font-size: 0.72rem;
  font-weight: 500;
  color: var(--cream-dim);
}

/* Calculadora */
.calc {
  max-width: 720px;
  margin: clamp(72px, 10vh, 112px) auto 0;
  padding: clamp(24px, 4vw, 44px);
  border: 1px solid var(--cream-faint);
  border-radius: 24px;
  background: var(--wine-900);
}

.calc__head {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  margin-bottom: 28px;
  text-align: center;
}

.calc__title {
  font-size: clamp(1.8rem, 6vw, 2.8rem);
}

.calc__rows {
  display: flex;
  flex-direction: column;
}

.row {
  display: grid;
  grid-template-columns: 1fr auto;
  align-items: center;
  gap: 8px 16px;
  padding: 16px 0;
  border-bottom: 1px solid var(--cream-faint);
}

.row__label {
  font-weight: 600;
}

.row__label span {
  display: block;
  font-size: 0.78rem;
  font-weight: 400;
  color: var(--cream-dim);
}

.row__sub {
  grid-column: 1 / -1;
  justify-self: end;
  font-size: 0.85rem;
  color: var(--cream-dim);
  font-variant-numeric: tabular-nums;
}

.stepper {
  display: flex;
  align-items: center;
  border: 1px solid var(--cream-faint);
  border-radius: 999px;
}

.stepper button {
  width: 44px;
  height: 44px;
  border: 0;
  background: none;
  font-size: 1.2rem;
}

.stepper input {
  width: 52px;
  border: 0;
  background: transparent;
  color: var(--cream);
  font: 600 1.05rem var(--font-sans);
  text-align: center;
  -moz-appearance: textfield;
}

.stepper input::-webkit-outer-spin-button,
.stepper input::-webkit-inner-spin-button {
  -webkit-appearance: none;
  margin: 0;
}

.calc__totals {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 12px;
  margin: 28px 0 0;
  text-align: center;
}

.calc__totals dd {
  margin: 6px 0 0;
  font-size: clamp(1.1rem, 4.4vw, 1.5rem);
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}

.calc__profit dd {
  color: var(--gold);
}

.calc__cta {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 12px;
  margin-top: 32px;
  text-align: center;
}

.calc__cta p {
  margin: 0;
  font-size: 0.85rem;
  color: var(--cream-dim);
}

.bottom {
  padding: 32px var(--gutter) 48px;
  border-top: 1px solid var(--cream-faint);
  text-align: center;
  font-size: 0.75rem;
  line-height: 1.8;
  color: var(--cream-dim);
}

.bottom p {
  margin: 0;
}

@media (max-width: 599px) {
  .size__facts dt {
    letter-spacing: 0.12em;
  }
}

@media (min-width: 600px) {
  .prov {
    padding-left: var(--gutter);
    padding-right: var(--gutter);
  }

  .size {
    padding: 28px;
  }
}

/* Escritorio: tres columnas */
@media (min-width: 960px) {
  .sizes {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 24px;
  }

  .size {
    gap: 24px;
  }

  .size__stage {
    height: 270px;
  }
}

@media (hover: hover) {
  .size {
    transition:
      border-color 0.4s,
      transform 0.6s var(--ease-out);
  }

  .size:hover {
    border-color: rgba(42, 6, 4, 0.32);
    transform: translateY(-4px);
  }
}

@media (prefers-reduced-motion: reduce) {
  .size:hover {
    transform: none;
  }
}

/* Cajas: subtítulo y precio unitario en su propia línea */
.size__ml span {
  display: block;
  margin-top: 8px;
}

.size__facts dd small {
  display: block;
  margin: 2px 0 0;
}

.intro {
  margin-bottom: 24px;
}
</style>
