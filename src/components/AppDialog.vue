<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'

// Modal nativo: el navegador da foco, Esc, top layer y vuelve el foco al botón que lo abrió
const props = defineProps<{ open: boolean; label: string; wide?: boolean }>()
const emit = defineEmits<{ close: [] }>()
const el = ref<HTMLDialogElement>()

watch(
  () => props.open,
  (open) => {
    if (!el.value) return
    if (open && !el.value.open) el.value.showModal()
    if (!open && el.value.open) el.value.close()
  },
)

onMounted(() => {
  if (props.open) el.value?.showModal()
  // Safari aún no tiene closedby="any": cerrar al tocar fuera del recuadro
  if (el.value && !('closedBy' in HTMLDialogElement.prototype)) {
    const d = el.value
    d.addEventListener('click', (e) => {
      if (e.target !== d) return
      const r = d.getBoundingClientRect()
      if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) d.close()
    })
  }
})
</script>

<template>
  <dialog ref="el" class="dlg" :class="{ 'dlg--wide': wide }" closedby="any" :aria-label="label" @close="emit('close')">
    <button class="dlg__x" type="button" aria-label="Cerrar" @click="el?.close()">
      <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
        <path d="M5 5l14 14M19 5L5 19" stroke="currentColor" stroke-width="1.4" />
      </svg>
    </button>
    <slot v-if="open" />
  </dialog>
</template>

<style scoped>
.dlg {
  width: min(920px, calc(100% - 24px));
  max-height: calc(100dvh - 24px);
  padding: 0;
  border: 1px solid var(--cream-faint);
  border-radius: 24px;
  background: var(--wine-900);
  color: var(--cream);
  box-shadow: 0 40px 120px rgba(0, 0, 0, 0.6);
}

.dlg--wide {
  width: min(1120px, calc(100% - 24px));
}

.dlg:modal {
  overscroll-behavior: contain;
}

.dlg::backdrop {
  overflow: hidden;
  overscroll-behavior: contain;
  background: rgba(20, 2, 1, 0.72);
  backdrop-filter: blur(6px);
}

.dlg[open] {
  animation: dlg-in 0.5s var(--ease-out);
}

@keyframes dlg-in {
  from {
    opacity: 0;
    transform: translateY(18px) scale(0.98);
  }
}

.dlg__x {
  position: sticky;
  top: 12px;
  z-index: 2;
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  margin: 12px 12px -56px auto;
  border: 1px solid var(--cream-faint);
  border-radius: 50%;
  background: rgba(36, 4, 3, 0.8);
}

.dlg__x:hover {
  border-color: var(--cream);
}

@media (prefers-reduced-motion: reduce) {
  .dlg[open] {
    animation: none;
  }
}
</style>
