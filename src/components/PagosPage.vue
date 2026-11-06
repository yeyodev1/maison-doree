<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { WHATSAPP } from '../data'

// /pagar: panel de pago con tarjeta (PayPhone). /pay-response: PayPhone vuelve aquí y confirmamos el pago.
// Se puede precargar: /pagar?monto=42&concepto=Pedido%20Juan
const props = defineProps<{ respuesta: boolean }>()
const q = new URLSearchParams(location.search)
const money = (n: number) => `$${n.toFixed(2).replace('.', ',')}`

// Formulario
const monto = ref<number | null>(Number(q.get('monto')) || null)
const concepto = ref(q.get('concepto') ?? '')
const email = ref('')
const telefono = ref('')
const enviando = ref(false)
const error = ref('')

async function pagar() {
  error.value = ''
  enviando.value = true
  try {
    const res = await fetch('/api/payphone', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ monto: monto.value, concepto: concepto.value, email: email.value, telefono: telefono.value }),
    })
    const data = await res.json()
    if (!res.ok || !data.url) throw new Error(data.error || 'No pudimos iniciar el pago.')
    location.href = data.url
  } catch (e) {
    error.value = e instanceof Error ? e.message : 'No pudimos iniciar el pago.'
    enviando.value = false
  }
}

// Respuesta
type Resultado = { status: string; amount?: number; reference?: string; authorizationCode?: string; transactionId?: number; cardBrand?: string; lastDigits?: string; message?: string }
const resultado = ref<Resultado | null>(null)

let robots: HTMLMetaElement | null = null
const prevTitle = document.title
onMounted(async () => {
  document.title = 'Pagos — Maison Dorée'
  robots = document.createElement('meta')
  robots.name = 'robots'
  robots.content = 'noindex, nofollow'
  document.head.appendChild(robots)

  if (!props.respuesta) return
  try {
    const res = await fetch(`/api/payphone?${new URLSearchParams({ id: q.get('id') ?? '', clientTransactionId: q.get('clientTransactionId') ?? '' })}`)
    resultado.value = await res.json()
  } catch {
    resultado.value = { status: 'Error', message: 'No pudimos confirmar el pago. Escríbenos por WhatsApp.' }
  }
})
onBeforeUnmount(() => {
  document.title = prevTitle
  robots?.remove()
})
</script>

<template>
  <header class="top">
    <a class="top__brand" href="/" aria-label="Maison Dorée, ir al inicio">
      <img src="/images/wordmark.png" alt="Maison Dorée" width="180" height="53" />
      <span>Ecuadorian &amp; French cream liqueur</span>
    </a>
  </header>

  <main class="pay">
    <!-- Panel de pago -->
    <section v-if="!respuesta" class="card" aria-labelledby="pay-title">
      <p class="eyebrow">Pagos</p>
      <h1 id="pay-title" class="display title">Paga tu pedido</h1>
      <p class="sub">Pago seguro con tarjeta de crédito o débito a través de PayPhone.</p>

      <form class="form" @submit.prevent="pagar">
        <label>
          <span>Monto a pagar (USD, IVA incluido)</span>
          <input v-model.number="monto" type="number" inputmode="decimal" min="1" max="10000" step="0.01" required placeholder="0,00" />
        </label>
        <label>
          <span>Concepto</span>
          <input v-model="concepto" type="text" maxlength="100" placeholder="Ej.: Pedido de 6 botellas" />
        </label>
        <label>
          <span>Correo (opcional)</span>
          <input v-model="email" type="email" maxlength="120" autocomplete="email" />
        </label>
        <label>
          <span>Teléfono (opcional)</span>
          <input v-model="telefono" type="tel" maxlength="15" autocomplete="tel" placeholder="+593…" />
        </label>

        <p v-if="error" class="error" role="alert">{{ error }}</p>

        <button class="btn btn--solid" type="submit" :disabled="enviando">
          {{ enviando ? 'Abriendo PayPhone…' : monto ? `Pagar ${money(monto)}` : 'Pagar' }}
        </button>
      </form>
    </section>

    <!-- Respuesta de PayPhone -->
    <section v-else class="card" aria-live="polite">
      <template v-if="!resultado">
        <p class="eyebrow">Pagos</p>
        <h1 class="display title">Confirmando tu pago…</h1>
      </template>

      <template v-else-if="resultado.status === 'Approved'">
        <p class="eyebrow">Pago aprobado</p>
        <h1 class="display title">¡Gracias!</h1>
        <p class="sub">Recibimos tu pago. Te escribiremos para coordinar la entrega.</p>
        <dl class="facts">
          <div><dt>Monto</dt><dd>{{ money(resultado.amount ?? 0) }}</dd></div>
          <div v-if="resultado.reference"><dt>Concepto</dt><dd>{{ resultado.reference }}</dd></div>
          <div v-if="resultado.cardBrand"><dt>Tarjeta</dt><dd>{{ resultado.cardBrand }} ···· {{ resultado.lastDigits }}</dd></div>
          <div><dt>Autorización</dt><dd>{{ resultado.authorizationCode }}</dd></div>
          <div><dt>Transacción</dt><dd>{{ resultado.transactionId }}</dd></div>
        </dl>
        <a class="btn btn--solid" href="/">Volver a Maison Dorée</a>
      </template>

      <template v-else>
        <p class="eyebrow">Pago no completado</p>
        <h1 class="display title">No se realizó el cobro</h1>
        <p class="sub">{{ resultado.status === 'Error' ? resultado.message : 'El pago fue cancelado o rechazado. No se debitó nada de tu tarjeta.' }}</p>
        <div class="actions">
          <a class="btn btn--solid" href="/pagar">Intentar de nuevo</a>
          <a class="btn" :href="WHATSAPP" target="_blank" rel="noopener">Escríbenos por WhatsApp</a>
        </div>
      </template>
    </section>
  </main>

  <footer class="bottom">
    <p>Bebe con moderación. Prohibida su venta a menores de 18 años.</p>
  </footer>
</template>

<style scoped>
.top {
  display: flex;
  justify-content: center;
  padding: 28px var(--gutter) 0;
}

.top__brand {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
}

.top__brand img {
  width: clamp(120px, 12vw, 170px);
  height: auto;
}

.top__brand span {
  font-family: var(--font-ecuadorian);
  font-size: 0.8rem;
  white-space: nowrap;
}

.pay {
  display: grid;
  place-items: center;
  min-height: 70vh;
  padding: clamp(40px, 8vh, 80px) 16px;
}

.card {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 16px;
  width: 100%;
  max-width: 480px;
  padding: clamp(28px, 5vw, 44px);
  border: 1px solid var(--cream-faint);
  border-radius: 24px;
  background: linear-gradient(180deg, rgba(244, 233, 216, 0.05), transparent);
  text-align: center;
}

.card .eyebrow {
  margin: 0;
}

.title {
  margin: 0;
  font-size: clamp(2rem, 7vw, 3.2rem);
}

.sub {
  margin: 0;
  color: var(--cream-dim);
  text-wrap: balance;
}

.form {
  display: flex;
  flex-direction: column;
  gap: 14px;
  width: 100%;
  margin-top: 8px;
  text-align: left;
}

.form label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 0.78rem;
  letter-spacing: 0.06em;
  color: var(--cream-dim);
}

.form input {
  min-height: 48px;
  padding: 0 14px;
  border: 1px solid var(--cream-faint);
  border-radius: 12px;
  background: rgba(244, 233, 216, 0.04);
  color: var(--cream);
  font: inherit;
  font-size: 1rem;
  letter-spacing: normal;
}

.form input:focus-visible {
  outline: 2px solid var(--gold);
  outline-offset: 1px;
}

.form .btn {
  margin-top: 8px;
  justify-content: center;
}

.form .btn:disabled {
  opacity: 0.6;
  cursor: progress;
}

.error {
  margin: 0;
  color: #f2a48f;
  font-size: 0.9rem;
}

.facts {
  display: grid;
  gap: 10px;
  width: 100%;
  margin: 8px 0;
}

.facts div {
  display: flex;
  justify-content: space-between;
  gap: 12px;
  padding-bottom: 10px;
  border-bottom: 1px solid var(--cream-faint);
}

.facts dt {
  color: var(--cream-dim);
}

.facts dd {
  margin: 0;
  text-align: right;
  overflow-wrap: anywhere;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 10px;
}

.bottom {
  padding: 0 var(--gutter) 40px;
  text-align: center;
  font-size: 0.78rem;
  color: var(--cream-dim);
}
</style>
