<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { DESCUENTO_PUNTOS, PUNTOS } from '../data'
import ShippingBar from './ShippingBar.vue'

// Puntos de venta, agrupados por ciudad. Douglas los agrega y borra desde /admin (api/puntos.ts)
type Punto = { nombre: string; ciudad: string; mapa?: string }
const puntos = ref<readonly Punto[]>([])
onMounted(async () => {
  puntos.value = await fetch('/api/puntos')
    .then((r) => (r.ok ? r.json() : PUNTOS))
    .catch(() => PUNTOS)
})
const ciudades = computed(() =>
  [...new Set(puntos.value.map((p) => p.ciudad))].map((ciudad) => ({ ciudad, puntos: puntos.value.filter((p) => p.ciudad === ciudad) })),
)
const tira = [DESCUENTO_PUNTOS]
</script>

<template>
  <section id="donde" class="where" aria-labelledby="where-title">
    <header class="where__head">
      <p v-reveal class="eyebrow">Puntos de venta</p>
      <h2 id="where-title" v-reveal:120 class="display where__title">Dónde encontrarnos</h2>
    </header>

    <ShippingBar class="where__bar" :items="tira" />

    <ul class="where__list">
      <li v-for="(c, i) in ciudades" :key="c.ciudad" v-reveal class="city" :style="{ '--reveal-delay': `${i * 80}ms` }">
        <h3 class="city__name">{{ c.ciudad }}</h3>
        <ul class="city__places">
          <li v-for="(p, j) in c.puntos" :key="`${p.nombre}-${j}`">
            <a v-if="p.mapa" class="place" :href="p.mapa" target="_blank" rel="noopener">
              <span class="place__name">{{ p.nombre }}</span>
              <span class="place__map">Mapa<span class="sr-only"> de {{ p.nombre }} (se abre en Google Maps)</span> <span aria-hidden="true">↗</span></span>
            </a>
            <span v-else class="place"><span class="place__name">{{ p.nombre }}</span></span>
          </li>
        </ul>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.where {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: clamp(28px, 5vh, 48px);
  padding: clamp(88px, 14vh, 160px) 0;
}

.where__head {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18px;
  padding: 0 var(--gutter);
  text-align: center;
}

.where__head .eyebrow {
  margin: 0;
}

.where__title {
  font-size: clamp(2.2rem, 7vw, 6rem);
}

.where__bar {
  align-self: stretch;
}

.where__list {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 320px), 1fr));
  gap: 16px;
  width: 100%;
  max-width: 1080px;
  margin: 0;
  padding: 0 var(--gutter);
  list-style: none;
}

.city {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 22px;
  border-radius: 22px;
  /* Recuadros claros sobre el fondo vino (Douglas pidió más contraste) */
  background: var(--cream);
  color: var(--wine-800);
}

.city__name {
  margin: 0;
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  color: var(--wine-500);
}

.city__places {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.place {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  min-height: 48px;
  padding: 10px 14px;
  border-radius: 14px;
  background: rgba(90, 20, 16, 0.08);
  transition: background-color 0.3s var(--ease-out);
}

.place:hover {
  background: rgba(90, 20, 16, 0.16);
}

.place:focus-visible {
  outline: 2px solid var(--wine-700);
  outline-offset: 2px;
}

.place__name {
  font-family: var(--font-display);
  font-size: 1.15rem;
}

.place__map {
  flex-shrink: 0;
  font-size: 0.68rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--wine-700);
}
</style>
