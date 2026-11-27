<script setup lang="ts">
import { computed, onBeforeUnmount, ref } from 'vue'
import { FLAVORS, NEW_FLAVORS, type Resena } from '../data'

const props = defineProps<{ r: Resena }>()
const sabor = computed(() => [...FLAVORS, ...NEW_FLAVORS].find((f) => f.id === props.r.sabor)?.name)
const inicial = computed(() => props.r.nombre.trim().charAt(0).toUpperCase())

// Audio con controles propios (los nativos no combinan con el vino); suena uno a la vez
const audio = ref<HTMLAudioElement>()
const sonando = ref(false)
const avance = ref(0)
const dur = ref(0)
const mmss = (s: number) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`

function toggle() {
  const a = audio.value
  if (!a) return
  if (a.paused) {
    document.querySelectorAll('audio').forEach((o) => o !== a && o.pause())
    a.play()
  } else a.pause()
}

function buscar(e: Event) {
  const a = audio.value
  if (a && dur.value) a.currentTime = (Number((e.target as HTMLInputElement).value) / 100) * dur.value
}

onBeforeUnmount(() => audio.value?.pause())
</script>

<template>
  <article class="rc">
    <span class="rc__quote" aria-hidden="true">“</span>
    <p class="rc__text">{{ r.texto }}</p>

    <div v-if="r.audio" class="player">
      <audio
        ref="audio"
        :src="r.audio"
        preload="metadata"
        @play="sonando = true"
        @pause="sonando = false"
        @loadedmetadata="dur = audio?.duration || 0"
        @timeupdate="avance = audio && dur ? (audio.currentTime / dur) * 100 : 0"
        @ended="avance = 0"
      ></audio>
      <button class="player__btn" type="button" :aria-label="`${sonando ? 'Pausar' : 'Escuchar'} el audio de ${r.nombre}`" @click="toggle">
        <svg v-if="!sonando" viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M8 5v14l11-7z" fill="currentColor" /></svg>
        <svg v-else viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="M7 5h4v14H7zM13 5h4v14h-4z" fill="currentColor" /></svg>
      </button>
      <input
        class="player__seek"
        type="range"
        min="0"
        max="100"
        step="0.1"
        :value="avance"
        :style="{ '--p': `${avance}%` }"
        :aria-label="`Avance del audio de ${r.nombre}`"
        @input="buscar"
      />
      <span class="player__time">{{ mmss(dur * (avance / 100) || dur) }}</span>
    </div>

    <footer class="rc__who">
      <img v-if="r.foto" class="rc__avatar" :src="r.foto" :alt="''" width="48" height="48" loading="lazy" />
      <span v-else class="rc__avatar" aria-hidden="true">{{ inicial }}</span>
      <div class="rc__id">
        <strong>{{ r.nombre }}</strong>
        <a v-if="r.instagram" :href="`https://www.instagram.com/${r.instagram}`" target="_blank" rel="noopener">
          @{{ r.instagram }}<span class="sr-only"> en Instagram (se abre en otra pestaña)</span>
        </a>
      </div>
      <span v-if="sabor" class="rc__fav">Favorito: {{ sabor }}</span>
    </footer>
    <span v-if="r.ejemplo" class="rc__demo">Ejemplo</span>
  </article>
</template>

<style scoped>
.rc {
  position: relative;
  display: flex;
  flex-direction: column;
  gap: 18px;
  height: 100%;
  padding: 28px 24px 22px;
  border: 1px solid var(--cream-faint);
  border-radius: 22px;
  background: linear-gradient(180deg, rgba(244, 233, 216, 0.06), rgba(244, 233, 216, 0.015));
}

.rc__quote {
  height: 32px;
  font-family: var(--font-display);
  font-size: 4rem;
  line-height: 1;
  color: var(--gold);
}

.rc__text {
  flex: 1;
  margin: 0;
  font-size: 1rem;
  line-height: 1.6;
  text-wrap: pretty;
}

.player {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 8px 14px 8px 8px;
  border-radius: 999px;
  background: rgba(244, 233, 216, 0.08);
}

.player__btn {
  flex: none;
  display: grid;
  place-items: center;
  width: 40px;
  height: 40px;
  border: 0;
  border-radius: 50%;
  background: var(--cream);
  color: var(--wine-800);
}

.player__seek {
  flex: 1;
  min-width: 0;
  height: 24px;
  margin: 0;
  background: transparent;
  appearance: none;
  cursor: pointer;
}

.player__seek::-webkit-slider-runnable-track {
  height: 3px;
  border-radius: 3px;
  background: linear-gradient(90deg, var(--gold) var(--p), var(--cream-faint) var(--p));
}

.player__seek::-moz-range-track {
  height: 3px;
  border-radius: 3px;
  background: linear-gradient(90deg, var(--gold) var(--p), var(--cream-faint) var(--p));
}

.player__seek::-webkit-slider-thumb {
  width: 12px;
  height: 12px;
  margin-top: -4.5px;
  border: 0;
  border-radius: 50%;
  background: var(--cream);
  appearance: none;
}

.player__seek::-moz-range-thumb {
  width: 12px;
  height: 12px;
  border: 0;
  border-radius: 50%;
  background: var(--cream);
}

.player__time {
  flex: none;
  min-width: 34px;
  font-size: 0.75rem;
  font-variant-numeric: tabular-nums;
  color: var(--cream-dim);
}

.rc__who {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px;
  padding-top: 16px;
  border-top: 1px solid var(--cream-faint);
}

.rc__avatar {
  flex: none;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  border-radius: 50%;
  object-fit: cover;
  background: var(--wine-600);
  font-family: var(--font-display);
  font-size: 1.2rem;
}

.rc__id {
  display: flex;
  flex-direction: column;
  min-width: 0;
  line-height: 1.3;
}

.rc__id strong {
  font-weight: 600;
}

.rc__id a {
  font-size: 0.85rem;
  color: var(--gold);
}

.rc__id a:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}

.rc__fav {
  margin-left: auto;
  padding: 5px 12px;
  border: 1px solid var(--cream-faint);
  border-radius: 999px;
  font-size: 0.68rem;
  letter-spacing: 0.12em;
  text-transform: uppercase;
  color: var(--cream-dim);
}

.rc__demo {
  position: absolute;
  top: 18px;
  right: 18px;
  padding: 3px 10px;
  border: 1px dashed var(--gold);
  border-radius: 999px;
  font-size: 0.62rem;
  letter-spacing: 0.2em;
  text-transform: uppercase;
  color: var(--gold);
}
</style>
