<script setup lang="ts">
import { FLAVORS } from '../data'

// Final del inicio: invita a tiendas, bares y restaurantes a vender Maison Dorée (lleva a /distribuidores)
const ventajas = ['Precio especial de distribuidor', 'Los cuatro sabores', 'Envío a todo el Ecuador']
</script>

<template>
  <section class="dist" aria-labelledby="dist-title">
    <a class="dist__card" href="/distribuidores">
      <div class="dist__text">
        <p v-reveal class="eyebrow">Distribuidores</p>
        <h2 id="dist-title" v-reveal:100 class="display dist__title">¿Quieres vender<br />nuestros productos?</h2>
        <p v-reveal:200 class="dist__sub">Tiendas, licorerías, bares, restaurantes y regalos empresariales: lleva Maison Dorée a tu negocio.</p>
        <ul v-reveal:300 class="dist__perks">
          <li v-for="v in ventajas" :key="v">{{ v }}</li>
        </ul>
        <span v-reveal:400 class="dist__btn">
          Quiero ser distribuidor
          <span class="dist__arrow" aria-hidden="true">→</span>
        </span>
      </div>

      <div class="dist__bottles" aria-hidden="true">
        <img v-for="(f, i) in FLAVORS" :key="f.id" :src="f.bottle" alt="" width="215" height="900" loading="lazy" :style="{ '--i': i }" />
      </div>
    </a>
  </section>
</template>

<style scoped>
.dist {
  padding: clamp(72px, 10vh, 120px) var(--gutter);
}

/* Toda la tarjeta es el enlace: se puede tocar en cualquier parte */
.dist__card {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 40px;
  overflow: hidden;
  max-width: 1280px;
  margin: 0 auto;
  padding: clamp(32px, 6vw, 72px);
  border: 1px solid rgba(201, 162, 74, 0.35);
  border-radius: 32px;
  background:
    radial-gradient(70% 90% at 90% 100%, rgba(201, 162, 74, 0.22), transparent 60%),
    linear-gradient(135deg, var(--wine-700), var(--wine-900));
  color: var(--cream);
  transition: border-color 0.4s var(--ease-out);
}

.dist__card:hover {
  border-color: var(--gold);
}

.dist__card:focus-visible {
  outline: 2px solid var(--gold);
  outline-offset: 4px;
}

.dist__text {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  gap: 18px;
}

.dist__text .eyebrow {
  margin: 0;
  color: var(--gold);
}

.dist__title {
  font-size: clamp(2.1rem, 5.4vw, 4.4rem);
}

.dist__sub {
  margin: 0;
  max-width: 46ch;
  color: var(--cream-dim);
  font-size: 1.02rem;
  text-wrap: pretty;
}

.dist__perks {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin: 0;
  padding: 0;
  list-style: none;
}

.dist__perks li {
  padding: 8px 14px;
  border: 1px solid var(--cream-faint);
  border-radius: 999px;
  font-size: 0.78rem;
  letter-spacing: 0.04em;
}

.dist__btn {
  position: relative;
  display: inline-flex;
  align-items: center;
  gap: 14px;
  min-height: 56px;
  margin-top: 8px;
  padding: 0 30px;
  overflow: hidden;
  border-radius: 999px;
  background: var(--gold);
  color: var(--wine-900);
  font-size: 0.8rem;
  font-weight: 600;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  box-shadow: 0 0 0 0 rgba(201, 162, 74, 0.5);
}

.dist__arrow {
  font-size: 1.2rem;
  letter-spacing: 0;
  transition: translate 0.4s var(--ease-out);
}

.dist__bottles {
  position: relative;
  display: flex;
  align-items: flex-end;
  justify-content: center;
  height: 240px;
}

.dist__bottles img {
  width: auto;
  height: 100%;
  margin: 0 -10px;
  filter: drop-shadow(0 20px 22px rgba(0, 0, 0, 0.5));
  rotate: calc((var(--i) - 1.5) * 5deg);
  transform-origin: 50% 100%;
  transition:
    rotate 0.6s var(--ease-out),
    translate 0.6s var(--ease-out);
  transition-delay: calc(var(--i) * 40ms);
}

@media (prefers-reduced-motion: no-preference) {
  /* El botón respira suave para llamar la atención */
  .dist__btn {
    animation: llama 2.8s ease-in-out infinite;
  }

  /* Un brillo cruza el botón de vez en cuando */
  .dist__btn::after {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(100deg, transparent 30%, rgba(255, 255, 255, 0.55) 50%, transparent 70%);
    translate: -120% 0;
    animation: brillo 3.6s ease-in-out infinite 1s;
  }

  .dist__card:hover .dist__arrow {
    translate: 6px 0;
  }

  .dist__card:hover .dist__bottles img {
    rotate: calc((var(--i) - 1.5) * 9deg);
    translate: 0 -10px;
  }
}

@keyframes llama {
  0%,
  100% {
    box-shadow: 0 0 0 0 rgba(201, 162, 74, 0.45);
  }
  50% {
    box-shadow: 0 0 0 12px rgba(201, 162, 74, 0);
  }
}

@keyframes brillo {
  0%,
  55% {
    translate: -120% 0;
  }
  100% {
    translate: 120% 0;
  }
}

@media (min-width: 900px) {
  .dist__card {
    flex-direction: row;
    align-items: center;
    justify-content: space-between;
  }

  .dist__bottles {
    flex: 0 0 40%;
    height: 340px;
  }
}
</style>
