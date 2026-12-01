<script setup lang="ts">
import { onBeforeUnmount, onMounted } from 'vue'
import { WHATSAPP } from '../data'

// /condiciones: términos de compra y política de privacidad (Douglas, 1 dic 2026: "para no tener inconvenientes después").
// Basado en la Ley Orgánica de Defensa del Consumidor y la Ley Orgánica de Protección de Datos Personales de Ecuador.
// Si cambia el texto de fondo, sube TERMINOS_VERSION (data.ts): cada pedido guarda la versión que aceptó el cliente.
const EMPRESA = 'MAISON DORÉE S.A.S.'
const RUC = '0993409413001'
const CORREO = 'maisondoreeliqueur@gmail.com'

const prevTitle = document.title
onMounted(() => {
  document.title = 'Términos y privacidad — Maison Dorée'
  if (location.hash) document.querySelector(location.hash)?.scrollIntoView()
})
onBeforeUnmount(() => (document.title = prevTitle))
</script>

<template>
  <header class="top">
    <a class="top__brand" href="/" aria-label="Maison Dorée, ir al inicio">
      <img src="/images/wordmark.png" alt="Maison Dorée" width="180" height="53" />
    </a>
  </header>

  <main class="legal">
    <p class="eyebrow">Maison Dorée</p>
    <h1 class="display legal__title">Términos y privacidad</h1>
    <p class="legal__meta">Vigentes desde el 1 de diciembre de 2026 · {{ EMPRESA }} · RUC {{ RUC }}</p>

    <nav class="legal__toc" aria-label="En esta página">
      <a href="#terminos">Términos y condiciones de compra</a>
      <a href="#privacidad">Política de privacidad y tratamiento de datos</a>
    </nav>

    <section id="terminos" aria-labelledby="t-terminos">
      <h2 id="t-terminos" class="legal__h2">Términos y condiciones de compra</h2>

      <h3>1. Quiénes somos</h3>
      <p>Esta tienda en línea pertenece a {{ EMPRESA }}, con RUC {{ RUC }}, fabricante de los licores crema Maison Dorée en Ecuador. Al comprar en este sitio aceptas estos términos.</p>

      <h3>2. Mayoría de edad</h3>
      <p>Vendemos bebidas alcohólicas solo a personas mayores de 18 años. Al comprar declaras que eres mayor de edad. La entrega se hace a una persona mayor de 18 años y podemos pedir un documento de identidad al entregar. Si el pedido es un regalo, quien lo recibe también debe ser mayor de edad.</p>

      <h3>3. Productos y precios</h3>
      <p>Los precios están en dólares de los Estados Unidos e incluyen IVA. Pueden cambiar sin aviso, pero se respeta el precio que viste al pagar. Las fotos son referenciales. Si un sabor se agota después de tu pago, te escribimos para cambiarlo por otro o devolverte el dinero, como prefieras.</p>

      <h3>4. Cajas para eventos</h3>
      <p>Cada caja trae botellas de un solo sabor y de una sola presentación (12 × 750 ml, 24 × 375 ml o 48 × 160 ml), al precio publicado y con el envío incluido. El ahorro que mostramos se calcula frente al precio de las mismas botellas compradas sueltas.</p>

      <h3>5. Pago</h3>
      <p>El pago se hace con tarjeta de crédito o débito a través de PayPhone, dentro de este sitio. Maison Dorée no ve ni guarda los datos de tu tarjeta. El pedido se confirma cuando PayPhone aprueba el pago.</p>

      <h3>6. Facturación</h3>
      <p>Emitimos factura electrónica. Si nos das tu cédula o RUC, la factura sale con esos datos y llega al correo que indiques; si no, sale a consumidor final. Revisa que los datos estén bien: después de emitida, una factura solo se corrige con nota de crédito.</p>

      <h3>7. Envío y entrega</h3>
      <p>El envío es gratis a todo el Ecuador por Servientrega y tarda de 24 a 72 horas en días hábiles desde la confirmación del pago. Los plazos pueden alargarse en zonas rurales, feriados o por causas de la transportista. Te avisamos por WhatsApp con el número de guía. Revisa que la dirección y el teléfono estén completos: si el paquete vuelve por datos incorrectos o porque nadie lo recibe, el nuevo envío puede tener costo.</p>

      <h3>8. Regalos y carta escrita a mano</h3>
      <p>Si eliges regalo, escribimos a mano la carta con el mensaje que nos dejas, sin costo. Podemos ajustar la ortografía y no escribimos mensajes ofensivos, discriminatorios o que vayan contra la ley; en ese caso te contactamos antes de enviar. Al darnos el nombre, la dirección y el teléfono de quien recibe, declaras que tienes su autorización para compartirlos con este fin.</p>

      <h3>9. Cambios, devoluciones y cancelaciones</h3>
      <p>Puedes cancelar tu pedido sin costo antes de que salga a Servientrega y te devolvemos el pago por el mismo medio. Como indica la Ley Orgánica de Defensa del Consumidor para compras a distancia, puedes devolver el producto dentro de los 3 días siguientes a recibirlo, siempre que la botella esté sellada, sin abrir y en su envoltorio original. Si llega roto, con fuga o distinto a lo que pediste, escríbenos dentro de esos 3 días con fotos y lo reponemos o te devolvemos el dinero, sin costo para ti. Por ser un producto de consumo, no aceptamos devoluciones de botellas abiertas salvo defecto de fabricación.</p>

      <h3>10. Conservación y consumo responsable</h3>
      <p>Nuestros licores crema se elaboran con leche y huevos: guárdalos en un lugar fresco, refrigera la botella después de abrirla y revisa la fecha de la etiqueta. Contienen alcohol, leche y huevo; no los consuman personas alérgicas a estos ingredientes, embarazadas ni quienes vayan a conducir. Bebe con moderación.</p>

      <h3>11. Propiedad intelectual</h3>
      <p>La marca Maison Dorée, sus etiquetas, el cóndor, las fotos y los videos son de sus titulares. No se pueden reproducir sin autorización escrita.</p>

      <h3>12. Reclamos y ley aplicable</h3>
      <p>Para cualquier reclamo escríbenos a <a :href="`mailto:${CORREO}`">{{ CORREO }}</a> o por <a :href="WHATSAPP" target="_blank" rel="noopener">WhatsApp</a>. Te respondemos en un máximo de 15 días. Estos términos se rigen por las leyes de Ecuador.</p>
    </section>

    <section id="privacidad" aria-labelledby="t-privacidad">
      <h2 id="t-privacidad" class="legal__h2">Política de privacidad y tratamiento de datos</h2>

      <h3>1. Responsable</h3>
      <p>{{ EMPRESA }}, RUC {{ RUC }}, es responsable de tus datos personales según la Ley Orgánica de Protección de Datos Personales del Ecuador. Contacto: <a :href="`mailto:${CORREO}`">{{ CORREO }}</a>.</p>

      <h3>2. Qué datos recogemos</h3>
      <ul>
        <li><strong>Al comprar:</strong> nombre, teléfono, correo, dirección y ciudad de entrega.</li>
        <li><strong>Si pides factura con tus datos:</strong> cédula o RUC, nombre o razón social, correo y dirección de facturación.</li>
        <li><strong>Si es un regalo:</strong> nombre y dirección de quien recibe, y el mensaje de la carta.</li>
        <li><strong>Del pago:</strong> PayPhone nos informa si el pago fue aprobado, el código de autorización y la marca y los últimos 4 dígitos de la tarjeta. Nunca recibimos el número completo ni el código de seguridad.</li>
        <li><strong>En el formulario de puntos de venta:</strong> nombre, empresa, ciudad, teléfono y correo.</li>
        <li><strong>En las reseñas:</strong> nombre, usuario de Instagram, comentario y nota de voz, solo si el cliente nos autoriza a publicarlos.</li>
      </ul>

      <h3>3. Para qué los usamos</h3>
      <ul>
        <li>Procesar tu pedido, cobrarlo, preparar la carta y entregarlo.</li>
        <li>Emitir la factura electrónica, como exige el SRI.</li>
        <li>Escribirte por WhatsApp, llamada o correo sobre tu pedido.</li>
        <li>Responder tu solicitud para ser punto de venta.</li>
        <li>Atender reclamos, cambios y devoluciones.</li>
      </ul>
      <p>La base legal es la ejecución de tu compra, el cumplimiento de obligaciones tributarias y tu consentimiento, que nos das al marcar la casilla antes de pagar o al enviar el formulario. No vendemos tus datos ni te enviamos publicidad sin tu permiso.</p>

      <h3>4. Con quién los compartimos</h3>
      <p>Solo con quienes nos ayudan a cumplir tu pedido, y solo lo que necesitan: PayPhone (pagos con tarjeta), Servientrega (envío: nombre, dirección y teléfono de quien recibe), el Servicio de Rentas Internas (facturación), Vercel (alojamiento de la web y de los pedidos) y FormSubmit (envío del formulario de puntos de venta a nuestro correo). Algunos de estos servicios guardan la información fuera del Ecuador, con medidas de seguridad adecuadas.</p>

      <h3>5. Cuánto tiempo los guardamos</h3>
      <p>Los datos del pedido se guardan mientras sea necesario para entregarlo y atender reclamos, y la información tributaria durante los 7 años que exige la ley. Los datos del formulario de puntos de venta se borran si no llegamos a un acuerdo en 12 meses.</p>

      <h3>6. Tus derechos</h3>
      <p>Puedes pedir acceso, rectificación, actualización, eliminación, oposición, portabilidad o suspensión del tratamiento de tus datos, y retirar tu consentimiento cuando quieras, escribiendo a <a :href="`mailto:${CORREO}`">{{ CORREO }}</a>. Te respondemos en un máximo de 15 días. Si no estás conforme con la respuesta, puedes acudir a la Superintendencia de Protección de Datos Personales.</p>

      <h3>7. Seguridad</h3>
      <p>Los pedidos se guardan en almacenamiento privado, al que solo entra el equipo de Maison Dorée con usuario y contraseña. La conexión del sitio es cifrada (HTTPS).</p>

      <h3>8. Menores de edad</h3>
      <p>No recogemos a sabiendas datos de menores de 18 años. Si detectamos un pedido de un menor, lo cancelamos y borramos sus datos.</p>
    </section>

    <a class="btn legal__back" href="/">Volver a Maison Dorée</a>
  </main>
</template>

<style scoped>
.top {
  display: flex;
  justify-content: center;
  padding: 28px var(--gutter) 0;
}

.top__brand img {
  width: clamp(110px, 12vw, 160px);
  height: auto;
}

.legal {
  max-width: 760px;
  margin: 0 auto;
  padding: clamp(40px, 8vh, 80px) var(--gutter) clamp(72px, 12vh, 120px);
  line-height: 1.75;
}

.legal .eyebrow {
  margin: 0 0 12px;
}

.legal__title {
  font-size: clamp(2rem, 6vw, 3.6rem);
}

.legal__meta {
  margin: 14px 0 0;
  font-size: 0.85rem;
  color: var(--cream-dim);
}

.legal__toc {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin: 32px 0 8px;
}

.legal__toc a {
  padding: 10px 16px;
  border: 1px solid var(--cream-faint);
  border-radius: 999px;
  font-size: 0.85rem;
}

.legal__toc a:hover {
  border-color: var(--gold);
}

section {
  scroll-margin-top: 24px;
}

.legal__h2 {
  margin: 56px 0 8px;
  padding-top: 24px;
  border-top: 1px solid var(--cream-faint);
  font-family: var(--font-display);
  font-weight: 400;
  font-size: clamp(1.5rem, 3.4vw, 2rem);
  line-height: 1.2;
}

h3 {
  margin: 28px 0 6px;
  font-size: 1rem;
  font-weight: 700;
  color: var(--gold);
}

p,
li {
  margin: 0;
  font-size: 0.95rem;
  color: var(--cream-dim);
  text-wrap: pretty;
}

ul {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin: 0 0 12px;
  padding-left: 20px;
}

strong {
  color: var(--cream);
}

.legal a:not(.btn) {
  color: var(--cream);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.legal__back {
  margin-top: 56px;
}
</style>
