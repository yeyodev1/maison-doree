<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { RESENAS_DEMO, type Resena } from '../data'
import AppDialog from './AppDialog.vue'
import ReviewCard from './ReviewCard.vue'

// Las reseñas se cargan desde /admin. Sin ninguna visible, la sección no aparece
// (con ?resenas=demo se ven tarjetas de ejemplo, marcadas como tal)
const reales = ref<Resena[]>([])
const demo = new URLSearchParams(location.search).get('resenas') === 'demo'
onMounted(async () => {
  reales.value = await fetch('/api/resenas').then((r) => (r.ok ? r.json() : [])).catch(() => [])
})
const lista = computed(() => (reales.value.length ? reales.value : demo ? RESENAS_DEMO : []))
const todas = ref(false)
const conAudio = computed(() => lista.value.filter((r) => r.audio).length)
</script>

<template>
  <section v-if="lista.length" id="resenas" class="reviews" aria-labelledby="reviews-title">
    <header class="reviews__head">
      <p v-reveal class="eyebrow">Ils en parlent</p>
      <h2 id="reviews-title" v-reveal:100 class="display reviews__title">Lo que dicen<br />nuestros clientes</h2>
      <p v-if="conAudio" v-reveal:200 class="reviews__sub">Escúchalos con su propia voz.</p>
    </header>

    <ul class="reviews__list">
      <li v-for="(r, i) in lista.slice(0, 3)" :key="r.id ?? i" v-reveal :style="{ '--reveal-delay': `${150 + i * 120}ms` }">
        <ReviewCard :r="r" />
      </li>
    </ul>

    <div v-if="lista.length > 3" class="reviews__more">
      <button class="btn" type="button" @click="todas = true">Ver todas las reseñas ({{ lista.length }})</button>
    </div>

    <AppDialog :open="todas" label="Todas las reseñas" wide @close="todas = false">
      <div class="all">
        <h1 class="display all__title">Lo que dicen nuestros clientes</h1>
        <ul class="all__list">
          <li v-for="(r, i) in lista" :key="r.id ?? i"><ReviewCard :r="r" /></li>
        </ul>
      </div>
    </AppDialog>
  </section>
</template>

<style scoped>
.reviews {
  padding: clamp(88px, 12vh, 140px) var(--gutter);
}

.reviews__head {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  margin-bottom: clamp(40px, 6vh, 72px);
  text-align: center;
}

.reviews__head .eyebrow,
.reviews__sub {
  margin: 0;
}

.reviews__title {
  font-size: clamp(2.2rem, 6vw, 4.6rem);
}

.reviews__sub {
  font-family: var(--font-script);
  font-size: 1.9rem;
  line-height: 1;
  color: var(--gold);
}

.reviews__list,
.all__list {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
  max-width: 1280px;
  margin: 0 auto;
  padding: 0;
  list-style: none;
}

.reviews__list li,
.all__list li {
  flex: 1 1 300px;
}

.reviews__more {
  display: flex;
  justify-content: center;
  margin-top: 40px;
}

.all {
  padding: clamp(28px, 5vw, 56px);
}

.all__title {
  margin: 0 56px 32px 0;
  font-size: clamp(1.8rem, 4vw, 2.8rem);
}

/* En el listado completo las tarjetas no se estiran solas en la última fila */
.all__list li {
  max-width: 520px;
}
</style>
