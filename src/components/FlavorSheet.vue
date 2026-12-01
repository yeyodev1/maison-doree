<script setup lang="ts">
import { computed } from 'vue'
import { BASE, FICHAS } from '../data'
import AppDialog from './AppDialog.vue'

export interface SheetFlavor {
  id: string
  name: string
  es: string
  img: string
  accent?: string
  venta: boolean // false = próximamente
}

const props = defineProps<{ flavor: SheetFlavor | null }>()
defineEmits<{ close: [] }>()
const ficha = computed(() => (props.flavor ? FICHAS[props.flavor.id] : null))
</script>

<template>
  <AppDialog :open="!!flavor && !!ficha" :label="flavor ? `${flavor.name}: ingredientes y receta` : ''" @close="$emit('close')">
    <article v-if="flavor && ficha" class="sheet" :style="{ '--accent': flavor.accent ?? '#c9a24a' }">
      <div class="sheet__media" :class="{ 'sheet__media--photo': !flavor.venta }">
        <span class="sheet__glow" aria-hidden="true"></span>
        <img :src="flavor.img" :alt="flavor.name" />
      </div>

      <div class="sheet__body">
        <p class="eyebrow">{{ flavor.es }}</p>
        <h1 class="display sheet__name">{{ flavor.name }}</h1>
        <p class="sheet__desc">{{ ficha.desc }}</p>

        <section class="block" aria-labelledby="ing-title">
          <h2 id="ing-title" class="block__title">Ingredientes</h2>
          <ul class="chips">
            <li v-for="i in BASE" :key="i">{{ i }}</li>
            <li v-for="i in ficha.propios" :key="i" class="chips__own">{{ i }}</li>
          </ul>
          <p class="block__note">Todos nuestros sabores parten de la misma base artesanal de licor de caña, leche entera, huevos, canela y azúcar. Lo marcado en dorado es lo que le da a este sabor su personalidad.</p>
        </section>

        <section class="block recipe" aria-labelledby="rec-title">
          <p class="recipe__kicker">La receta de la casa</p>
          <h2 id="rec-title" class="recipe__name">{{ ficha.receta.nombre }}</h2>
          <p class="recipe__intro">{{ ficha.receta.intro }}</p>
          <div class="recipe__cols">
            <div>
              <h3 class="block__title">Necesitas</h3>
              <ul class="list">
                <li v-for="i in ficha.receta.ingredientes" :key="i">{{ i }}</li>
              </ul>
            </div>
            <div>
              <h3 class="block__title">Preparación</h3>
              <ol class="steps">
                <li v-for="p in ficha.receta.pasos" :key="p">{{ p }}</li>
              </ol>
            </div>
          </div>
        </section>

        <a v-if="flavor.venta" class="btn btn--solid sheet__buy" :href="`/pagar?sabor=${flavor.id}`">Comprar {{ flavor.name }}</a>
        <p v-else class="sheet__soon">Nuevo sabor · Muy pronto en la tienda</p>
      </div>
    </article>
  </AppDialog>
</template>

<style scoped>
.sheet {
  display: flex;
  flex-direction: column;
}

.sheet__media {
  position: relative;
  display: flex;
  align-items: center;
  justify-content: center;
  height: 300px;
  padding: 32px 0 0;
  background: radial-gradient(120% 90% at 50% 100%, color-mix(in srgb, var(--accent) 22%, transparent), transparent 70%);
}

.sheet__media img {
  position: relative;
  height: 100%;
  width: auto;
  object-fit: contain;
  filter: drop-shadow(0 24px 30px rgba(0, 0, 0, 0.5));
}

.sheet__media--photo {
  padding: 0;
}

.sheet__media--photo img {
  width: 100%;
  object-fit: cover;
  filter: none;
}

.sheet__glow {
  position: absolute;
  inset: 20% 25% 0;
  background: radial-gradient(closest-side, color-mix(in srgb, var(--accent) 45%, transparent), transparent);
  filter: blur(30px);
}

.sheet__body {
  display: flex;
  flex-direction: column;
  gap: 18px;
  padding: clamp(24px, 5vw, 48px);
}

.sheet__body .eyebrow {
  margin: 0;
}

.sheet__name {
  font-size: clamp(2rem, 6vw, 3.4rem);
}

.sheet__desc {
  margin: 0;
  color: var(--cream-dim);
  font-size: 1.02rem;
  text-wrap: pretty;
}

.block {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding-top: 18px;
  border-top: 1px solid var(--cream-faint);
}

.block__title {
  margin: 0;
  font-size: 0.72rem;
  font-weight: 600;
  letter-spacing: 0.28em;
  text-transform: uppercase;
  color: var(--gold);
}

.block__note {
  margin: 0;
  font-size: 0.85rem;
  color: var(--cream-dim);
}

.chips {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.chips li {
  padding: 7px 14px;
  border: 1px solid var(--cream-faint);
  border-radius: 999px;
  font-size: 0.85rem;
}

.chips .chips__own {
  border-color: var(--gold);
  color: var(--gold);
}

.recipe {
  padding: clamp(20px, 4vw, 32px);
  border: 1px solid var(--cream-faint);
  border-radius: 20px;
  background: rgba(244, 233, 216, 0.04);
}

.recipe__kicker {
  margin: 0;
  font-family: var(--font-script);
  font-size: 1.8rem;
  line-height: 1;
  color: var(--gold);
}

.recipe__name {
  margin: 0;
  font-family: var(--font-display);
  font-weight: 400;
  font-size: clamp(1.4rem, 4vw, 2rem);
  line-height: 1.05;
}

.recipe__intro {
  margin: 0;
  color: var(--cream-dim);
}

.recipe__cols {
  display: flex;
  flex-wrap: wrap;
  gap: 24px 40px;
  margin-top: 6px;
}

.recipe__cols > div {
  flex: 1 1 240px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.list,
.steps {
  margin: 0;
  padding: 0;
  list-style: none;
  font-size: 0.95rem;
}

.list li {
  padding: 7px 0;
  border-bottom: 1px dashed var(--cream-faint);
}

.steps {
  counter-reset: paso;
}

.steps li {
  position: relative;
  padding: 6px 0 10px 40px;
  counter-increment: paso;
}

.steps li::before {
  content: counter(paso);
  position: absolute;
  left: 0;
  top: 4px;
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  border-radius: 50%;
  background: var(--cream);
  color: var(--wine-800);
  font-size: 0.8rem;
  font-weight: 600;
}

.sheet__buy {
  align-self: flex-start;
}

.sheet__soon {
  margin: 0;
  font-size: 0.78rem;
  letter-spacing: 0.24em;
  text-transform: uppercase;
  color: var(--gold);
}

@media (min-width: 820px) {
  .sheet {
    flex-direction: row;
    align-items: stretch;
  }

  .sheet__media {
    position: sticky;
    top: 0;
    flex: 0 0 36%;
    height: auto;
    max-height: calc(100dvh - 26px);
    padding: 56px 24px;
  }

  .sheet__media--photo {
    padding: 0;
  }

  /* Deja libre la columna del botón de cerrar */
  .sheet__body {
    padding-right: 76px;
  }
}
</style>
