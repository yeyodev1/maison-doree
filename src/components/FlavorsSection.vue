<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { CAJA_EVENTO, FLAVORS } from '../data'

defineEmits<{ receta: [id: string] }>()

// Solo se vende la botella de 750 ml; el precio lo edita Douglas en /admin
const precio = ref<number | null>(null)
onMounted(async () => {
  const p = await fetch('/api/precios').then((r) => r.json()).catch(() => null)
  if (p?.['750']) precio.value = p['750']
})

// Los cuatro sabores a la vista de golpe; entran escalonados con v-reveal
const STAGGER = 140
</script>

<template>
  <section id="sabores" class="flavors" aria-labelledby="sabores-title">
    <img class="flavors__eagle" src="/images/eagle-tint.png" alt="" aria-hidden="true" />

    <header class="flavors__head">
      <h2 id="sabores-title" v-reveal class="eyebrow flavors__title">Descubre los sabores</h2>
      <span v-reveal:120 class="flavors__line" aria-hidden="true"></span>
    </header>

    <ul class="flavors__list">
      <li
        v-for="(f, i) in FLAVORS"
        :key="f.id"
        v-reveal
        class="flavor"
        :style="{ '--accent': f.accent, '--reveal-delay': `${200 + i * STAGGER}ms` }"
      >
        <!-- Arco como el de Saint Manicho (Douglas, audio 28 nov): botella sobre una mesa con brillo y reflejo, no una línea -->
        <div class="flavor__arch">
          <span class="flavor__glow" aria-hidden="true"></span>
          <span class="flavor__table" aria-hidden="true"></span>
          <div class="flavor__stand">
            <img class="b" :src="f.bottle" :alt="`${f.name} 750 ml`" width="215" height="900" loading="lazy" />
            <img class="b b--mirror" :src="f.bottle" alt="" width="215" height="900" loading="lazy" aria-hidden="true" />
          </div>
          <span class="flavor__ml">750 ml</span>
        </div>

        <div class="flavor__info">
          <h3 class="display flavor__name">{{ f.name }}</h3>
          <p class="flavor__es">{{ f.es }}</p>
          <p class="flavor__note">{{ f.note }}</p>
          <p v-if="precio" class="flavor__price">${{ precio.toFixed(2).replace('.', ',') }} <span>· Envío gratis</span></p>
          <a class="btn flavor__buy" :href="`/pagar?sabor=${f.id}`">Comprar</a>
          <button class="flavor__recipe" type="button" @click="$emit('receta', f.id)">Ingredientes y receta</button>
        </div>
      </li>
    </ul>

    <!-- Cajas para eventos (Douglas, 28 nov 2026): ya no son para distribuidores -->
    <a v-reveal class="evt" href="/pagar#eventos">
      <span class="evt__kicker">Para tus eventos</span>
      <span class="display evt__title">Caja de {{ CAJA_EVENTO.botellas }} botellas a ${{ CAJA_EVENTO.precio }}</span>
      <span class="evt__sub">Envío incluido · Te ahorras ${{ CAJA_EVENTO.ahorro }} por caja</span>
      <span class="btn evt__btn">Ver cajas <span aria-hidden="true">→</span></span>
    </a>
  </section>
</template>

<style scoped>
/* Mobile first: dos columnas en móvil, cuatro en escritorio */
.flavors {
  position: relative;
  overflow: hidden;
  /* Abajo deja espacio al botón flotante de WhatsApp */
  padding: clamp(72px, 11vh, 128px) 16px clamp(88px, 12vh, 140px);
}

.flavors__eagle {
  position: absolute;
  right: -30%;
  top: 50%;
  width: 90vw;
  max-width: 640px;
  transform: translateY(-50%);
  opacity: 0.16;
  pointer-events: none;
}

.flavors__head {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18px;
  margin-bottom: clamp(40px, 7vh, 80px);
  text-align: center;
}

.flavors__title {
  margin: 0;
}

.flavors__line {
  display: block;
  width: 64px;
  height: 1px;
  background: var(--cream-faint);
}

.flavors__list {
  position: relative;
  display: flex;
  flex-wrap: wrap;
  gap: 48px 12px;
  max-width: 1400px;
  margin: 0 auto;
  padding: 0;
  list-style: none;
}

.flavor {
  flex: 1 1 calc(50% - 6px);
  min-width: 0;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 18px;
  text-align: center;
}

.flavor__arch {
  position: relative;
  overflow: hidden;
  width: 100%;
  aspect-ratio: 2 / 3;
  border-radius: 999px 999px 0 0;
  /* Fondo de estudio como la foto de Saint Manicho: luz cálida arriba, crema que se oscurece hacia la mesa */
  background:
    radial-gradient(75% 55% at 50% 32%, color-mix(in srgb, var(--accent) 16%, #fbf4e8), transparent 72%),
    linear-gradient(180deg, #f3e8d6 0%, #ead9bf 72%, #e2cdae 100%);
}

.flavor__glow {
  position: absolute;
  inset: 16% 12% 26%;
  background: radial-gradient(closest-side, color-mix(in srgb, var(--accent) 40%, transparent), transparent);
  filter: blur(30px);
  opacity: 0.55;
  transition: opacity 0.6s var(--ease-out);
  pointer-events: none;
}

/* Mesa brillante: el borde se funde con el fondo (sin línea) y tiene un brillo detrás de la botella */
.flavor__table {
  position: absolute;
  inset: auto 0 0;
  height: 30%;
  background:
    radial-gradient(55% 38% at 50% 26%, rgba(255, 250, 240, 0.7), transparent 70%),
    linear-gradient(180deg, rgba(196, 158, 116, 0) 0%, rgba(196, 158, 116, 0.28) 22%, rgba(160, 118, 84, 0.4) 70%, rgba(120, 80, 56, 0.5) 100%);
}

.flavor__stand {
  position: absolute;
  left: 50%;
  bottom: 13%;
  height: 72%;
  aspect-ratio: 215 / 900;
  translate: -50% 0;
}

.b {
  display: block;
  width: 100%;
  height: 100%;
  object-fit: contain;
  filter: drop-shadow(14px 10px 14px rgba(70, 30, 14, 0.22));
}

/* Reflejo sobre la mesa: la misma botella de cabeza, que se desvanece */
.b--mirror {
  position: absolute;
  top: 100%;
  left: 0;
  scale: 1 -1;
  opacity: 0.32;
  filter: blur(1.2px);
  -webkit-mask-image: linear-gradient(to top, #000 0%, transparent 24%);
  mask-image: linear-gradient(to top, #000 0%, transparent 24%);
  pointer-events: none;
}

/* Sombra de contacto donde la botella toca la mesa */
.flavor__stand::after {
  content: '';
  position: absolute;
  left: -22%;
  right: -22%;
  bottom: -1.6%;
  height: 4%;
  border-radius: 50%;
  background: radial-gradient(closest-side, rgba(50, 14, 6, 0.42), transparent);
  pointer-events: none;
}

.flavor__ml {
  position: absolute;
  top: 30%;
  right: 8%;
  padding: 6px 11px;
  border: 1px solid rgba(58, 8, 5, 0.3);
  border-radius: 999px;
  background: rgba(251, 246, 238, 0.75);
  color: var(--wine-700);
  font-size: 0.6rem;
  font-weight: 600;
  letter-spacing: 0.18em;
}

.flavor__info {
  display: flex;
  flex: 1;
  flex-direction: column;
  align-items: center;
  gap: 8px;
}

.flavor__name {
  /* Siempre el alto de dos líneas para que subtítulos y botones queden alineados */
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 2.1em;
  font-size: clamp(1.15rem, 5vw, 1.6rem);
  line-height: 1.05;
  text-wrap: balance;
}

.flavor__es {
  margin: 0;
  font-family: var(--font-sans);
  font-size: 0.64rem;
  letter-spacing: 0.2em;
  text-transform: uppercase;
}

.flavor__note {
  flex: 1;
  margin: 0;
  font-family: var(--font-sans);
  font-size: 0.85rem;
  line-height: 1.5;
  text-wrap: balance;
  color: var(--cream-dim);
  text-wrap: pretty;
}

.flavor__price {
  margin: 0;
  font-family: var(--font-sans);
  font-size: 1.05rem;
  font-weight: 600;
  letter-spacing: 0.06em;
  color: var(--gold);
}

.flavor__price span {
  font-size: 0.72rem;
  font-weight: 400;
  letter-spacing: 0.1em;
  color: var(--cream-dim);
}

.flavor__recipe {
  padding: 8px 4px;
  border: 0;
  background: none;
  font-size: 0.72rem;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--cream-dim);
  text-decoration: underline;
  text-underline-offset: 5px;
  text-decoration-color: var(--cream-faint);
}

.flavor__recipe:hover {
  color: var(--cream);
  text-decoration-color: currentColor;
}

.flavor__buy {
  min-height: 44px;
  padding: 0 24px;
  font-size: 0.72rem;
}

/* Hover sutil: las botellas suben un poco y el halo se enciende */
@media (hover: hover) {
  .flavor:hover .flavor__glow {
    opacity: 1;
  }

}

/* Caja para tus eventos */
.evt {
  position: relative;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  max-width: 720px;
  margin: clamp(56px, 9vh, 96px) auto 0;
  padding: clamp(24px, 4vw, 40px);
  border: 1px solid rgba(201, 162, 74, 0.4);
  border-radius: 28px;
  background: radial-gradient(80% 120% at 50% 0%, rgba(201, 162, 74, 0.16), transparent 65%);
  text-align: center;
  transition: border-color 0.4s var(--ease-out);
}

.evt:hover {
  border-color: var(--gold);
}

.evt:focus-visible {
  outline: 2px solid var(--gold);
  outline-offset: 4px;
}

.evt__kicker {
  font-size: 0.7rem;
  font-weight: 600;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  color: var(--gold);
}

.evt__title {
  font-size: clamp(1.5rem, 4vw, 2.4rem);
  text-wrap: balance;
}

.evt__sub {
  color: var(--cream-dim);
  font-size: 0.95rem;
}

.evt__btn {
  min-height: 44px;
  margin-top: 6px;
  padding: 0 24px;
  font-size: 0.72rem;
}

/* Tablet */
@media (min-width: 600px) {
  .flavors {
    padding-left: var(--gutter);
    padding-right: var(--gutter);
  }

  .flavors__list {
    gap: 64px 24px;
  }

  .flavor {
    flex-basis: calc(50% - 12px);
  }




  .flavor__es {
    font-size: 0.74rem;
    letter-spacing: 0.3em;
  }

  .flavor__note {
    font-size: 0.95rem;
  }
}

/* Escritorio: los cuatro en una fila */
@media (min-width: 1024px) {
  .flavors__eagle {
    right: -6%;
    width: 48vw;
  }

  .flavors__list {
    flex-wrap: nowrap;
    gap: clamp(20px, 2.4vw, 40px);
  }

  .flavor {
    flex: 1 1 0;
  }




  .flavor__name {
    font-size: clamp(1.3rem, 1.9vw, 1.9rem);
  }
}

@media (prefers-reduced-motion: reduce) {
  .flavor__glow {
    transition: none;
  }
}
</style>
