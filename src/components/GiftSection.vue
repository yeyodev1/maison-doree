<script setup lang="ts">
import { ENTREGA, ENVIO } from '../data'

// Regalos (Douglas, 26 nov 2026): un solo envoltorio para todas las ventas (papel kraft mate vino con el cóndor);
// lo único que cambia en un regalo es la carta, que el equipo escribe a mano y no cuesta nada.
const pasos = [
  { t: 'Elige', d: 'Escoge los sabores y tamaños que quieres regalar.' },
  { t: 'Cuéntanos', d: 'Marca «Es un regalo» y dinos para quién es, de parte de quién, el motivo y lo que quieres decirle.' },
  { t: 'Lo escribimos a mano', d: 'Una persona de nuestro equipo escribe tu carta a mano y la envía con la botella.' },
]
</script>

<template>
  <section id="regalos" class="gift" aria-labelledby="gift-title">
    <div class="gift__media">
      <img v-reveal="'zoom'" src="/images/caja-regalo.jpg" alt="Caja de Maison Dorée envuelta en papel mate color vino con el cóndor de la marca al centro" width="1600" height="1986" loading="lazy" />
      <span v-reveal:300 class="gift__stamp">Sin costo</span>
    </div>

    <div class="gift__body">
      <p v-reveal class="eyebrow">L'art d'offrir</p>
      <h2 id="gift-title" v-reveal:100 class="display gift__title">Regala<br />Maison Dorée</h2>
      <p v-reveal:200 class="gift__lead">
        Cada botella viaja envuelta en nuestro papel mate color vino con el cóndor de la casa. Si es un regalo, le
        sumamos una carta escrita a mano con tus palabras, para cualquier ocasión: cumpleaños, aniversario,
        graduación, Navidad, San Valentín, un detalle empresarial o una disculpa.
      </p>

      <ol class="steps">
        <li v-for="(p, i) in pasos" :key="p.t" v-reveal :style="{ '--reveal-delay': `${300 + i * 120}ms` }">
          <span class="steps__n" aria-hidden="true">{{ i + 1 }}</span>
          <div>
            <h3>{{ p.t }}</h3>
            <p>{{ p.d }}</p>
          </div>
        </li>
      </ol>

      <div v-reveal:500 class="gift__foot">
        <a class="btn btn--solid" href="/pagar?regalo=1">Enviar un regalo</a>
        <p class="gift__ship">{{ ENVIO }}<br />{{ ENTREGA }}</p>
      </div>
    </div>
  </section>
</template>

<style scoped>
.gift {
  display: flex;
  flex-direction: column;
  gap: clamp(40px, 6vw, 96px);
  max-width: 1280px;
  margin: 0 auto;
  padding: clamp(88px, 12vh, 140px) var(--gutter);
}

.gift__media {
  position: relative;
  overflow: hidden;
  width: min(100%, 520px);
  margin: 0 auto;
  aspect-ratio: 4 / 5;
  border-radius: 999px 999px 24px 24px;
  background: #efe3cf;
}

.gift__media img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.gift__stamp {
  position: absolute;
  right: 18px;
  bottom: 18px;
  padding: 8px 16px;
  border-radius: 999px;
  background: var(--wine-700);
  color: var(--cream);
  font-size: 0.66rem;
  font-weight: 600;
  letter-spacing: 0.24em;
  text-transform: uppercase;
}

.gift__body {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.gift__body .eyebrow {
  margin: 0;
}

.gift__title {
  font-size: clamp(2.4rem, 7vw, 5.2rem);
}

.gift__lead {
  margin: 0;
  max-width: 56ch;
  color: var(--cream-dim);
  font-size: 1.02rem;
  text-wrap: pretty;
}

.steps {
  display: flex;
  flex-direction: column;
  margin: 0;
  padding: 0;
  list-style: none;
}

.steps li {
  display: flex;
  gap: 18px;
  padding: 18px 0;
  border-top: 1px solid var(--cream-faint);
}

.steps__n {
  flex: none;
  font-family: var(--font-display);
  font-size: 1.6rem;
  line-height: 1;
  color: var(--gold);
}

.steps h3 {
  margin: 0 0 4px;
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.22em;
  text-transform: uppercase;
}

.steps p {
  margin: 0;
  color: var(--cream-dim);
  font-size: 0.95rem;
}

.gift__foot {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 18px 28px;
}

.gift__ship {
  margin: 0;
  font-size: 0.8rem;
  letter-spacing: 0.06em;
  color: var(--cream-dim);
}

@media (min-width: 960px) {
  .gift {
    flex-direction: row;
    align-items: center;
  }

  .gift__media {
    flex: 0 0 42%;
    margin: 0;
  }
}
</style>
