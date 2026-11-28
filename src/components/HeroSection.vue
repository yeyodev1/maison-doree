<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'

// Portada con el video de Saint Manicho de fondo, siempre en bucle (Douglas, 28 nov 2026).
// Arranca en silencio (los navegadores no dejan reproducir con sonido sin un toque);
// al aceptar la puerta de edad se prende el sonido, y el botón del altavoz lo apaga o prende.
const emit = defineEmits<{ play: [src: string, title: string] }>()

const video = ref<HTMLVideoElement>()
const sonido = ref(false)

function ponerSonido(on: boolean) {
  const v = video.value
  if (!v) return
  v.muted = !on
  sonido.value = on
  v.play().catch(() => {
    // Si el navegador no deja sonar, sigue en silencio para que el fondo nunca se detenga
    v.muted = true
    sonido.value = false
    v.play().catch(() => {})
  })
}
const alAceptar = () => ponerSonido(true)

onMounted(() => window.addEventListener('md-edad-ok', alAceptar))
onBeforeUnmount(() => window.removeEventListener('md-edad-ok', alAceptar))
</script>

<template>
  <section id="top" class="hero">
    <video
      ref="video"
      class="hero__video"
      src="/video/hero.mp4"
      poster="/video/hero-poster.jpg"
      autoplay
      muted
      loop
      playsinline
      preload="auto"
      aria-hidden="true"
    ></video>
    <div class="hero__shade" aria-hidden="true"></div>

    <div class="hero__content">
      <h1 class="hero__title">
        <span v-reveal:150>El secreto más dulce</span>
        <span v-reveal:350>se sirve con hielo.</span>
      </h1>
      <p v-reveal:550 class="hero__sub">Prueba sus diferentes sabores.</p>
      <div v-reveal:750 class="hero__actions">
        <a class="btn" href="/pagar">Compra ahora</a>
        <button
          class="hero__film"
          type="button"
          @click="emit('play', '/video/saint-manicho.mp4', 'Saint Manicho — el film')"
        >
          <span class="hero__film-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24" width="14" height="14"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
          </span>
          <span>Ver el film</span>
        </button>
      </div>
    </div>

    <button class="hero__sound" type="button" :aria-label="sonido ? 'Silenciar el video' : 'Activar el sonido del video'" :aria-pressed="sonido" @click="ponerSonido(!sonido)">
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path d="M4 9v6h4l5 4V5L8 9H4z" fill="currentColor" />
        <template v-if="sonido">
          <path d="M16 8.5a5 5 0 0 1 0 7" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
          <path d="M18.5 6a8.5 8.5 0 0 1 0 12" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
        </template>
        <path v-else d="M16.5 9.5l5 5m0-5l-5 5" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" />
      </svg>
      <span v-if="sonido" class="hero__bars" aria-hidden="true"><i></i><i></i><i></i></span>
    </button>

    <a class="hero__scroll" href="#sabores" aria-label="Bajar a los sabores">
      <span></span>
    </a>
  </section>
</template>

<style scoped>
.hero {
  position: relative;
  min-height: calc(100svh - var(--bar-h));
  display: flex;
  align-items: flex-end;
  overflow: hidden;
  background: var(--wine-950);
  /* Borde inferior curvo, como la referencia (no recto) */
  border-bottom-left-radius: clamp(56px, 9vw, 160px);
  isolation: isolate;
}

.hero__video {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
}

/* Altavoz sin texto: abajo a la izquierda, ondas que se mueven mientras suena */
.hero__sound {
  position: absolute;
  z-index: 2;
  left: var(--gutter);
  bottom: 32px;
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 6px;
  min-width: 48px;
  height: 48px;
  padding: 0 14px;
  border: 1px solid rgba(244, 233, 216, 0.35);
  border-radius: 999px;
  background: rgba(28, 3, 2, 0.35);
  backdrop-filter: blur(8px);
  color: var(--cream);
  transition:
    background-color 0.3s,
    border-color 0.3s;
}

.hero__sound:hover {
  border-color: var(--cream);
  background: rgba(28, 3, 2, 0.55);
}

.hero__sound:focus-visible {
  outline: 2px solid var(--gold);
  outline-offset: 3px;
}

.hero__bars {
  display: flex;
  align-items: flex-end;
  gap: 2px;
  height: 14px;
}

.hero__bars i {
  width: 2px;
  height: 100%;
  border-radius: 1px;
  background: var(--gold);
  transform-origin: bottom;
  scale: 1 0.5;
}

@media (prefers-reduced-motion: no-preference) {
  .hero__bars i {
    animation: ola 0.9s ease-in-out infinite;
  }

  .hero__bars i:nth-child(2) {
    animation-delay: -0.3s;
  }

  .hero__bars i:nth-child(3) {
    animation-delay: -0.6s;
  }
}

@keyframes ola {
  0%,
  100% {
    scale: 1 0.3;
  }
  50% {
    scale: 1 1;
  }
}

.hero__shade {
  position: absolute;
  inset: 0;
  background:
    linear-gradient(180deg, rgba(28, 3, 2, 0.45) 0%, transparent 16%),
    linear-gradient(90deg, rgba(28, 3, 2, 0.6) 0%, transparent 50%);
}

.hero__content {
  position: relative;
  z-index: 1;
  width: 100%;
  padding: 0 var(--gutter) clamp(110px, 16vh, 170px);
}

.hero__title {
  margin: 0;
  font-family: var(--font-script);
  font-weight: 400;
  font-size: clamp(4rem, 9vw, 8.5rem);
  line-height: 0.92;
}

.hero__title span {
  display: block;
}

.hero__title,
.hero__sub {
  text-shadow: 0 2px 24px rgba(20, 2, 1, 0.45);
}

.hero__sub {
  margin: 22px 0 34px;
  font-family: var(--font-sans);
  font-weight: 500;
  letter-spacing: 0.28em;
  text-transform: uppercase;
  font-size: clamp(0.8rem, 1vw, 0.95rem);
}

.hero__actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 28px;
}

.hero__film {
  display: inline-flex;
  align-items: center;
  gap: 14px;
  border: 0;
  background: none;
  padding: 0;
  font-size: 0.8rem;
  font-weight: 500;
  letter-spacing: 0.24em;
  text-transform: uppercase;
}

.hero__film-icon {
  position: relative;
  display: grid;
  place-items: center;
  width: 52px;
  height: 52px;
  border-radius: 50%;
  background: var(--cream);
  color: var(--wine-800);
  transition: transform 0.4s var(--ease-out);
}

.hero__film-icon::after {
  content: '';
  position: absolute;
  inset: -6px;
  border-radius: 50%;
  border: 1px solid rgba(244, 233, 216, 0.5);
  animation: pulse 2.6s var(--ease-out) infinite;
}

.hero__film:hover .hero__film-icon {
  transform: scale(1.08);
}

@keyframes pulse {
  0% {
    transform: scale(0.9);
    opacity: 1;
  }
  100% {
    transform: scale(1.35);
    opacity: 0;
  }
}


.hero__scroll {
  position: absolute;
  z-index: 2;
  left: 50%;
  bottom: 28px;
  width: 1px;
  height: 56px;
  overflow: hidden;
  background: var(--cream-faint);
}

.hero__scroll span {
  position: absolute;
  inset: 0;
  background: var(--cream);
  animation: drip 2.2s var(--ease-out) infinite;
}

@keyframes drip {
  0% {
    transform: translateY(-100%);
  }
  100% {
    transform: translateY(100%);
  }
}

@media (max-width: 700px) {
  .hero__shade {
    background:
      linear-gradient(180deg, rgba(28, 3, 2, 0.6) 0%, transparent 25%),
      linear-gradient(0deg, rgba(28, 3, 2, 0.92) 0%, rgba(28, 3, 2, 0.4) 55%, transparent 80%);
  }

  .hero__scroll {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .hero__film-icon::after,
  .hero__scroll span {
    animation: none;
  }
}
</style>
