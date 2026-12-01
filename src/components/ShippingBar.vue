<script setup lang="ts">
import { ENTREGA, ENVIO } from '../data'

// Cinta fina arriba de todo (pedido de Douglas): que se sepa del envío gratis antes de llegar al pago.
// También se usa en Puntos de venta con sus propias frases.
const props = defineProps<{ items?: readonly string[] }>()
const items = props.items ?? [ENVIO, ENTREGA, 'Cada botella viaja envuelta para regalo', 'Carta escrita a mano, sin costo']
</script>

<template>
  <div class="bar">
    <p class="sr-only">{{ items.join('. ') }}.</p>
    <div class="bar__track" aria-hidden="true">
      <!-- Dos copias iguales: al moverse -50% el bucle no se nota -->
      <ul v-for="n in 2" :key="n" class="bar__list">
        <li v-for="t in items" :key="t">{{ t }}</li>
        <li v-for="t in items" :key="`${t}-b`">{{ t }}</li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.bar {
  position: relative;
  z-index: 21;
  overflow: hidden;
  height: var(--bar-h);
  background: var(--cream);
  color: var(--wine-800);
}

.bar__track {
  display: flex;
  width: max-content;
  height: 100%;
  animation: bar-run 48s linear infinite;
}

.bar:hover .bar__track {
  animation-play-state: paused;
}

.bar__list {
  display: flex;
  align-items: center;
  margin: 0;
  padding: 0;
  list-style: none;
}

.bar__list li {
  display: flex;
  align-items: center;
  gap: 28px;
  padding-right: 28px;
  font-size: 0.68rem;
  font-weight: 600;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  white-space: nowrap;
}

.bar__list li::after {
  content: '✦';
  font-size: 0.6rem;
  color: var(--wine-500);
}

@keyframes bar-run {
  to {
    transform: translateX(-50%);
  }
}

/* Sin movimiento: solo la primera frase, centrada */
@media (prefers-reduced-motion: reduce) {
  .bar__track {
    animation: none;
    width: 100%;
    justify-content: center;
  }

  .bar__list:last-child,
  .bar__list li:not(:first-child) {
    display: none;
  }

  .bar__list li::after {
    content: none;
  }
}
</style>
