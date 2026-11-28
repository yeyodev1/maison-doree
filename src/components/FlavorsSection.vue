<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { FLAVORS } from '../data'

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
        <!-- Arco como la ventana de "Próximamente", con la botella de 750 ml -->
        <div class="flavor__arch">
          <span class="flavor__glow" aria-hidden="true"></span>
          <span class="flavor__floor" aria-hidden="true"></span>
          <img class="b" :src="f.bottle" :alt="`${f.name} 750 ml`" width="215" height="900" loading="lazy" />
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
  display: flex;
  align-items: flex-end;
  justify-content: center;
  width: 100%;
  aspect-ratio: 2 / 3;
  padding-bottom: 9%;
  border-radius: 999px 999px 0 0;
  background:
    radial-gradient(80% 60% at 50% 38%, color-mix(in srgb, var(--accent) 22%, #f7efe2), transparent 75%),
    linear-gradient(180deg, #f4e9d8, #e6d6bc);
}

.flavor__glow {
  position: absolute;
  inset: 18% 10% 20%;
  background: radial-gradient(closest-side, color-mix(in srgb, var(--accent) 45%, transparent), transparent);
  filter: blur(30px);
  opacity: 0.6;
  transition: opacity 0.6s var(--ease-out);
  pointer-events: none;
}

/* Mesa: franja inferior un poco más oscura y sombra bajo la botella */
.flavor__floor {
  position: absolute;
  inset: auto 0 0;
  height: 16%;
  background: linear-gradient(180deg, rgba(90, 20, 16, 0.08), rgba(90, 20, 16, 0.16));
}

.flavor__floor::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 30%;
  width: 34%;
  height: 14px;
  translate: -50% 0;
  border-radius: 50%;
  background: radial-gradient(closest-side, rgba(40, 6, 4, 0.45), transparent);
}

.b {
  position: relative;
  height: 78%;
  width: auto;
  filter: drop-shadow(0 14px 18px rgba(40, 6, 4, 0.35));
  transition: transform 0.7s var(--ease-out);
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

  .flavor:hover .b {
    transform: translateY(-8px);
  }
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
  .b,
  .flavor__glow {
    transition: none;
  }

  .flavor:hover .b {
    transform: none;
  }
}
</style>
