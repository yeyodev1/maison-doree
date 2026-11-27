<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { FLAVORS, WHATSAPP } from '../data'

// Vista privada para distribuidores: solo se llega por el link /distribuidores (no está en el menú)
// Precios iguales para cualquier sabor. Mayorista y PVP se editan en /admin › Precios
// (estos son los de Douglas del 10/10/2026, por si la API no responde)
type SizeId = '750' | '375' | '160'
const mayorista = reactive<Record<SizeId, number>>({ '750': 14, '375': 7, '160': 3.5 })
const pvp = reactive<Record<SizeId, number>>({ '750': 20, '375': 10, '160': 5 })
const BASE = [
  { id: '750', ml: '750 ml', label: 'Botella', iva: true, h: 300 },
  { id: '375', ml: '375 ml', label: 'Media', iva: true, h: 212 },
  { id: '160', ml: '160 ml', label: 'Mini', iva: true, h: 190 },
] as const
const SIZES = computed(() => BASE.map((s) => ({ ...s, mayorista: mayorista[s.id], pvp: pvp[s.id] })))

const flavorId = ref(FLAVORS[0].id)
const flavor = computed(() => FLAVORS.find((f) => f.id === flavorId.value) ?? FLAVORS[0])

function image(id: SizeId) {
  const f = flavor.value
  return id === '750' ? f.bottle : id === '375' ? f.ticket : f.mini
}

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
    cost += n * s.mayorista
    sale += n * s.pvp
  }
  return { units, cost, sale, profit: sale - cost }
})

const order = computed(() => {
  const lines = SIZES.value.filter((s) => qty[s.id] > 0).map((s) => `• ${qty[s.id]} × ${s.ml} (${money(s.mayorista)} c/u)`)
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
        Precio mayorista y precio de venta sugerido. <strong>Cualquier sabor tiene el mismo precio.</strong>
      </p>
    </section>

    <div v-reveal:280 class="chips" role="radiogroup" aria-label="Ver botellas del sabor">
      <button
        v-for="f in FLAVORS"
        :key="f.id"
        type="button"
        role="radio"
        class="chip"
        :aria-checked="f.id === flavorId"
        :style="{ '--accent': f.accent }"
        @click="flavorId = f.id"
      >
        <span class="chip__dot" aria-hidden="true"></span>{{ f.name }}
      </button>
    </div>

    <ul class="sizes">
      <li
        v-for="(s, i) in SIZES"
        :key="s.id"
        v-reveal
        class="size"
        :style="{ '--accent': flavor.accent, '--reveal-delay': `${300 + i * 120}ms` }"
      >
        <div class="size__stage">
          <span class="size__glow" aria-hidden="true"></span>
          <img
            :key="flavor.id"
            class="size__img"
            :src="image(s.id)"
            :alt="`${flavor.name} ${s.ml}`"
            :style="{ '--h': `${s.h}px` }"
          />
        </div>

        <div class="size__body">
          <p class="size__ml">{{ s.ml }} <span>· {{ s.label }}</span></p>

          <div class="price">
            <span class="price__tag">Precio mayorista</span>
            <span class="price__value">{{ money(s.mayorista) }}</span>
            <span class="price__note">{{ s.iva ? 'Incluye IVA' : 'Por unidad' }}</span>
          </div>

          <dl class="size__facts">
            <div>
              <dt>PVP sugerido</dt>
              <dd>{{ money(s.pvp) }}</dd>
            </div>
            <div>
              <dt>Tu ganancia</dt>
              <dd>
                {{ money(s.pvp - s.mayorista) }}
                <small>{{ Math.round(((s.pvp - s.mayorista) / s.pvp) * 100) }}%</small>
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
            {{ s.ml }}
            <span>{{ money(s.mayorista) }} c/u</span>
          </label>
          <div class="stepper">
            <button type="button" :aria-label="`Quitar una de ${s.ml}`" @click="step(s.id, -1)">−</button>
            <input
              :id="`q-${s.id}`"
              v-model.number="qty[s.id]"
              type="number"
              inputmode="numeric"
              min="0"
              max="999"
              @blur="clean(s.id)"
            />
            <button type="button" :aria-label="`Agregar una de ${s.ml}`" @click="step(s.id, 1)">+</button>
          </div>
          <span class="row__sub">{{ money((qty[s.id] || 0) * s.mayorista) }}</span>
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
.chips {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 8px;
  margin: 36px auto clamp(40px, 6vh, 64px);
}

.chip {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  min-height: 40px;
  padding: 0 16px;
  border: 1px solid var(--cream-faint);
  border-radius: 999px;
  background: transparent;
  font-size: 0.78rem;
  letter-spacing: 0.08em;
  color: var(--cream-dim);
  transition:
    border-color 0.3s,
    color 0.3s,
    background-color 0.3s;
}

.chip__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--accent);
}

.chip[aria-checked='true'] {
  border-color: var(--cream);
  color: var(--cream);
  background: rgba(42, 6, 4, 0.04);
}

/* Tarjetas por presentación */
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
  grid-template-columns: 110px 1fr;
  align-items: center;
  gap: 18px;
  padding: 20px;
  border: 1px solid var(--cream-faint);
  border-radius: 20px;
  background: linear-gradient(180deg, rgba(42, 6, 4, 0.03), transparent);
}

.size__stage {
  position: relative;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  height: 170px;
}

.size__glow {
  position: absolute;
  inset: 10% 0 0;
  background: radial-gradient(closest-side, color-mix(in srgb, var(--accent) 40%, transparent), transparent);
  filter: blur(22px);
  transition: background 0.5s;
}

.size__img {
  position: relative;
  width: auto;
  height: calc(var(--h) * 0.55);
  filter: drop-shadow(0 16px 22px rgba(42, 6, 4, 0.22));
  animation: in 0.6s var(--ease-out);
}

@keyframes in {
  from {
    opacity: 0;
    transform: translateY(10px);
  }
}

.size__body {
  display: flex;
  flex-direction: column;
  gap: 14px;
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
    grid-template-columns: 150px 1fr;
    padding: 28px;
  }

  .size__stage {
    height: 220px;
  }

  .size__img {
    height: calc(var(--h) * 0.72);
  }
}

/* Escritorio: tres columnas */
@media (min-width: 960px) {
  .sizes {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    gap: 24px;
  }

  .size {
    grid-template-columns: 1fr;
    align-items: start;
    gap: 24px;
    text-align: center;
  }

  .size__stage {
    height: 320px;
  }

  .size__img {
    height: var(--h);
  }

  .size__body {
    align-items: center;
  }

  .size__facts {
    width: 100%;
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
  .size__img {
    animation: none;
  }

  .size:hover {
    transform: none;
  }
}
</style>
