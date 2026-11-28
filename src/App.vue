<script setup lang="ts">
import { ref } from 'vue'
import { FLAVORS, NEW_FLAVORS, WHATSAPP } from './data'
import AgeGate from './components/AgeGate.vue'
import SiteHeader from './components/SiteHeader.vue'
import HeroSection from './components/HeroSection.vue'
import FlavorsSection from './components/FlavorsSection.vue'
import NewFlavorsSection from './components/NewFlavorsSection.vue'
import StorySection from './components/StorySection.vue'
import WhereSection from './components/WhereSection.vue'
import ContactSection from './components/ContactSection.vue'
import SiteFooter from './components/SiteFooter.vue'
import FilmModal from './components/FilmModal.vue'
import ShippingBar from './components/ShippingBar.vue'
import GiftSection from './components/GiftSection.vue'
import ReviewsSection from './components/ReviewsSection.vue'
import FlavorSheet, { type SheetFlavor } from './components/FlavorSheet.vue'
import DistribuidoresPage from './components/DistribuidoresPage.vue'
import PagosPage from './components/PagosPage.vue'
import AdminPage from './components/AdminPage.vue'
import DistribuidoresCta from './components/DistribuidoresCta.vue'

// /distribuidores: lista de precios para distribuidores, solo por link (no está en el menú)
const path = location.pathname.replace(/\/+$/, '')
const distribuidores = path === '/distribuidores'
// /pagar (tienda), /pay-response (PayPhone) y /admin (precios y pedidos), ver api/
const pagos = path === '/pagar' || path === '/pay-response'

// Propuesta de color del footer: ?footer=blanco | ?footer=gris (por defecto)
const footer = new URLSearchParams(location.search).get('footer') === 'blanco' ? 'blanco' : 'gris'

const film = ref<{ src: string; title: string } | null>(null)
function play(src: string, title: string) {
  film.value = { src, title }
}

// Ficha de un sabor (ingredientes y receta)
const sheet = ref<SheetFlavor | null>(null)
function receta(id: string) {
  const f = FLAVORS.find((x) => x.id === id)
  const n = NEW_FLAVORS.find((x) => x.id === id)
  if (f) sheet.value = { id, name: f.name, es: f.es, img: f.bottle, accent: f.accent, venta: true }
  else if (n) sheet.value = { id, name: n.name, es: n.es, img: n.image, venta: false }
}
</script>

<template>
  <AgeGate />

  <DistribuidoresPage v-if="distribuidores" />

  <PagosPage v-else-if="pagos" :respuesta="path === '/pay-response'" />

  <AdminPage v-else-if="path === '/admin'" />

  <template v-else>
  <ShippingBar />
  <SiteHeader />

  <main>
    <HeroSection @play="play" />
    <FlavorsSection @receta="receta" />
    <hr class="rule" />
    <NewFlavorsSection @receta="receta" />
    <hr class="rule" />
    <GiftSection />
    <ReviewsSection />
    <StorySection />
    <WhereSection />
    <hr class="rule" />
    <ContactSection />
    <DistribuidoresCta />
  </main>

  <SiteFooter :variant="footer" />
  </template>

  <a class="wa" :class="{ 'wa--up': pagos }" :href="WHATSAPP" target="_blank" rel="noopener" aria-label="Escríbenos por WhatsApp">
    <svg viewBox="0 0 24 24" width="30" height="30" aria-hidden="true">
      <path
        fill="currentColor"
        d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347m-5.421 7.403h-.004a9.87 9.87 0 0 1-5.031-1.378l-.361-.214-3.741.982.998-3.648-.235-.374a9.86 9.86 0 0 1-1.51-5.26c.001-5.45 4.436-9.884 9.888-9.884 2.64 0 5.122 1.03 6.988 2.898a9.825 9.825 0 0 1 2.893 6.994c-.003 5.45-4.437 9.884-9.885 9.884m8.413-18.297A11.815 11.815 0 0 0 12.05 0C5.495 0 .16 5.335.157 11.892c0 2.096.547 4.142 1.588 5.945L.057 24l6.305-1.654a11.882 11.882 0 0 0 5.683 1.448h.005c6.554 0 11.89-5.335 11.893-11.893a11.821 11.821 0 0 0-3.48-8.413Z"
      />
    </svg>
  </a>

  <FlavorSheet :flavor="sheet" @close="sheet = null" />
  <FilmModal :src="film?.src ?? null" :title="film?.title ?? ''" @close="film = null" />
</template>

<style scoped>
/* En el checkout del celular sube para no tapar la barra del total */
@media (max-width: 959px) {
  .wa.wa--up {
    bottom: 210px;
  }
}

.wa {
  position: fixed;
  right: 20px;
  bottom: 20px;
  z-index: 40;
  display: grid;
  place-items: center;
  width: 56px;
  height: 56px;
  border-radius: 50%;
  /* Logo de WhatsApp en el vino de la marca (el verde resaltaba demasiado) */
  background: var(--wine-700);
  color: var(--cream);
  border: 1px solid rgba(244, 233, 216, 0.22);
  box-shadow: 0 10px 28px rgba(0, 0, 0, 0.35);
  transition: transform 0.35s var(--ease-out);
}

.wa:hover {
  transform: scale(1.06);
}
</style>
