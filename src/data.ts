export const WHATSAPP = 'https://wa.me/593985504731'

export const SOCIALS = [
  { name: 'Facebook', href: 'https://www.facebook.com/people/Maison-Dor%C3%A9e/61594443597304' },
  { name: 'Instagram', href: 'https://www.instagram.com/maisondoreec' },
  { name: 'TikTok', href: 'https://www.tiktok.com/@maisondoreec' },
  { name: 'WhatsApp', href: WHATSAPP },
] as const

export interface Flavor {
  id: string
  name: string
  es: string
  note: string
  accent: string
  bottle: string
  ticket: string
  mini: string
}

export const FLAVORS: Flavor[] = [
  {
    id: 'vanille',
    name: 'Vanille Classique',
    es: 'Vainilla clásica',
    note: 'Licor crema sabor a vainilla. Se sirve con hielo.',
    accent: '#c9a24a',
    bottle: '/images/bottle-vanille.png',
    ticket: '/images/ticket-vanille.png',
    mini: '/images/mini-vanille.png',
  },
  {
    id: 'cacao',
    name: 'Nuit de Cacao',
    es: 'Noche de cacao',
    note: 'Licor crema sabor a cacao ecuatoriano. Se sirve con hielo.',
    accent: '#8a5a3c',
    bottle: '/images/bottle-cacao.png',
    ticket: '/images/ticket-cacao.png',
    mini: '/images/mini-cacao.png',
  },
  {
    id: 'brise',
    name: 'Brise Mentholée',
    es: 'Brisa mentolada',
    note: 'Licor crema sabor a menta. Se sirve con hielo.',
    accent: '#3f8f3a',
    bottle: '/images/bottle-brise.png',
    ticket: '/images/ticket-brise.png',
    mini: '/images/mini-brise-v2.png',
  },
  {
    id: 'creme',
    name: 'Crème Cappuccino',
    es: 'Crema de capuchino',
    note: 'Licor crema sabor a capuchino. Se sirve con hielo.',
    accent: '#a0673f',
    bottle: '/images/bottle-creme.png',
    ticket: '/images/ticket-creme.png',
    mini: '/images/mini-creme.png',
  },
]

export const NEW_FLAVORS = [
  {
    id: 'saint-manicho',
    name: 'Saint Manicho',
    es: 'Santo Manicho',
    note: 'Licor crema de chocolate y maní.',
    image: '/images/arco-saint-manicho-v3.jpg',
  },
  {
    id: 'pistache',
    name: 'Délice de Pistache',
    es: 'Delicia de pistacho',
    note: 'Licor crema de pistacho.',
    image: '/images/arco-pistache-v3.jpg',
  },
] as const

// Envío y regalo (Douglas, 24 nov y 5 dic 2026): envío gratis por Servientrega; las botellas van en su caja de cartón
// con el cóndor, SIN papel regalo (Servientrega la abre para revisar); si es regalo, la carta escrita a mano es gratis.
export const ENVIO = 'Envío gratis a todo el Ecuador'
export const ENTREGA = 'Entrega en 24 a 72 horas por Servientrega'

// Cajas para tus eventos (Douglas, 28 nov y 1 dic 2026): un sabor por caja, $200 con envío incluido,
// en las tres presentaciones. Ahorro fijo de $100 en todas (Douglas, 2 dic 2026).
export const CAJA_EVENTO = { precio: 200, ahorro: 100, botellas: { '750': 12, '375': 24, '160': 48 } } as const
export type CajaTam = keyof typeof CAJA_EVENTO.botellas

// Puntos de venta (Douglas, 28 nov 2026), agrupados por ciudad en el orden en que los mandó
export const PUNTOS = [
  { nombre: 'Hummis', ciudad: 'Pedro Carbo', mapa: 'https://maps.app.goo.gl/eTGx5hozef4MxWJw8' },
  { nombre: 'Manta Fusión', ciudad: 'Pedro Carbo', mapa: 'https://maps.app.goo.gl/jp5wgJyX9JPuSdMp8' },
  { nombre: 'Hummis', ciudad: 'Sabanilla', mapa: 'https://maps.app.goo.gl/5S1MjPeQ2KGwQM9t6' },
  { nombre: 'Don Blas', ciudad: 'Sabanilla', mapa: 'https://maps.app.goo.gl/Yg138oKqS8vrNiRc9' },
  { nombre: 'La Cabaña', ciudad: 'Isidro Ayora', mapa: 'https://maps.app.goo.gl/6p6EbrgWN11bMxo26' },
  { nombre: 'Dervic', ciudad: 'Isidro Ayora', mapa: 'https://maps.app.goo.gl/Gh5GC2JJ8npPnLbX7' },
  { nombre: 'D’Resak', ciudad: 'Cascol', mapa: 'https://maps.app.goo.gl/PKfJxN2CxjzpZcdb7' },
  { nombre: 'Casa Gallo', ciudad: 'Samborondón', mapa: 'https://maps.app.goo.gl/KELGa6tnvQvi8sK16' },
  { nombre: 'Hornito Rosa', ciudad: 'Portoviejo', mapa: 'https://maps.app.goo.gl/xDuc1H9n1zrpA4yD7' },
  { nombre: 'Montuvio', ciudad: 'Portoviejo', mapa: 'https://maps.app.goo.gl/c9Kr6bzCfriJgBZX6' },
] as const
// Versión de /condiciones (términos y privacidad) que acepta cada comprador; súbela si cambia el texto de fondo
export const TERMINOS_VERSION = '2026-12-01'

export const DESCUENTO_PUNTOS = 'Descuento del 20% en todos nuestros puntos de venta'

export const MOTIVOS = [
  'Cumpleaños', 'Aniversario', 'Graduación', 'San Valentín', 'Navidad', 'Año nuevo', 'Día de la madre', 'Día del padre',
  'Boda', 'Bebé en camino', 'Agradecimiento', 'Empresarial', 'Disculpas', 'Halloween', 'Solo porque sí', 'Otro',
] as const

// Ficha de cada sabor: descripción, ingredientes y receta (textos de Douglas)
export const BASE = ['Licor de caña', 'Leche entera', 'Huevos', 'Canela', 'Azúcar']

export interface Ficha {
  desc: string
  propios: string[] // lo que se suma a la base artesanal
  receta: { nombre: string; intro: string; ingredientes: string[]; pasos: string[] }
}

export const FICHAS: Record<string, Ficha> = {
  vanille: {
    desc: 'La elegancia de la tradición en una botella. Textura suave, cremosa y sedosa, con delicadas notas de vainilla que crean una experiencia dulce y equilibrada. Ideal solo, con hielo o como base de tus preparaciones.',
    propios: ['Esencia de vainilla'],
    receta: {
      nombre: 'Piña Colada Maison Dorée',
      intro: 'Tropical, cremosa y refrescante: la piña colada de siempre, convertida en algo especial.',
      ingredientes: ['½ piña picada', '½ taza de crema de coco', '120 ml de Vanille Classique', 'Hielo al gusto'],
      pasos: [
        'Coloca la piña, la crema de coco y el hielo en la licuadora.',
        'Agrega Vanille Classique.',
        'Licúa hasta conseguir una mezcla homogénea y cremosa.',
        'Sirve en copa y decora con un trozo de piña.',
      ],
    },
  },
  cacao: {
    desc: 'El auténtico encanto del cacao ecuatoriano en una presentación cremosa. Notas chocolatosas, suavidad y una textura envolvente, para quienes buscan un sabor profundo, dulce y equilibrado.',
    propios: ['Cacao puro 100 % (pasta de cacao natural compactada)'],
    receta: {
      nombre: 'Cacao Banana Shake',
      intro: 'Cacao y banano en una bebida espesa, cremosa y llena de sabor.',
      ingredientes: ['120 ml de Nuit de Cacao', '1 banano maduro', '150 ml de leche', '1 bola de helado de vainilla', 'Hielo al gusto', 'Chocolate rallado para decorar'],
      pasos: [
        'Pela y corta el banano en trozos.',
        'Colócalo en la licuadora con la leche y el helado.',
        'Agrega Nuit de Cacao.',
        'Incorpora el hielo y licúa hasta obtener una textura cremosa.',
        'Sirve en vaso y decora con chocolate rallado.',
      ],
    },
  },
  brise: {
    desc: 'Una experiencia refrescante y diferente. La suavidad de Maison Dorée con notas frescas e intensas de menta: un perfil aromático y cremoso para quienes buscan sabores originales.',
    propios: ['Esencia de menta'],
    receta: {
      nombre: 'Chocolate Mint Milkshake',
      intro: 'Chocolate y menta, dos clásicos unidos en una preparación irresistible.',
      ingredientes: ['120 ml de Brise Mentholée', '2 bolas de helado de chocolate', '100 ml de leche', '1 cucharada de chocolate líquido', 'Hielo al gusto', 'Chocolate rallado para decorar'],
      pasos: [
        'Coloca el helado de chocolate, la leche y el hielo en la licuadora.',
        'Agrega Brise Mentholée.',
        'Incorpora el chocolate líquido.',
        'Licúa hasta obtener una mezcla espesa y cremosa.',
        'Sirve y decora con chocolate rallado.',
      ],
    },
  },
  creme: {
    desc: 'Para los amantes del café. El carácter aromático del café con una textura cremosa y suave; notas tostadas y dulces en equilibrio, para quienes disfrutan sabores intensos y sofisticados.',
    propios: ['Café liofilizado'],
    receta: {
      nombre: 'Frappé de Cappuccino Maison Dorée',
      intro: 'Fría, cremosa y con todo el carácter del café, para cualquier momento.',
      ingredientes: ['120 ml de Crème Cappuccino', '100 ml de leche', '1 taza de hielo', '1 cucharadita de café instantáneo', 'Crema batida para decorar', 'Chocolate rallado al gusto'],
      pasos: [
        'Coloca en la licuadora la leche, el hielo y el café instantáneo.',
        'Incorpora Crème Cappuccino.',
        'Licúa hasta conseguir una textura frappé.',
        'Sirve en un vaso alto.',
        'Decora con crema batida y chocolate rallado.',
      ],
    },
  },
  pistache: {
    desc: 'El encanto del pistacho en versión cremosa. Notas delicadas de frutos secos con una textura suave, densa y sedosa: el equilibrio entre dulzura y carácter para quienes disfrutan sabores elegantes.',
    propios: ['Crema de pistacho'],
    receta: {
      nombre: 'Pistachio Dream',
      intro: 'Fría y cremosa, con el pistacho de protagonista y delicadas notas de vainilla.',
      ingredientes: ['120 ml de Délice de Pistache', '100 ml de leche', '1 bola de helado de vainilla', '1 cucharada de pistachos triturados', 'Hielo al gusto', 'Pistachos picados para decorar'],
      pasos: [
        'Coloca la leche, el helado de vainilla y el hielo en la licuadora.',
        'Agrega Délice de Pistache.',
        'Incorpora los pistachos triturados.',
        'Licúa hasta obtener una mezcla homogénea y cremosa.',
        'Sirve en copa y decora con pistachos picados.',
      ],
    },
  },
  'saint-manicho': {
    desc: 'Chocolate y maní, dos sabores irresistibles. Notas de cacao con el característico tostado del maní, textura cremosa y perfil dulce: una experiencia indulgente para los amantes del chocolate y los frutos secos.',
    propios: ['Cacao puro 100 % (pasta de cacao natural compactada)', 'Crema de maní', 'Maní triturado'],
    receta: {
      nombre: 'Manicho Chocolate Shake',
      intro: 'Inspirada en el clásico chocolate con maní: espesa y cremosa en cada sorbo.',
      ingredientes: ['120 ml de Saint Manicho', '2 bolas de helado de vainilla', '100 ml de leche', '1 cucharada de mantequilla de maní', '1 cucharada de chocolate líquido', 'Hielo al gusto', 'Maní triturado para decorar'],
      pasos: [
        'Coloca el helado, la leche y el hielo en la licuadora.',
        'Agrega Saint Manicho.',
        'Incorpora la mantequilla de maní y el chocolate líquido.',
        'Licúa hasta conseguir una consistencia espesa y cremosa.',
        'Sirve y decora con maní triturado y un toque de chocolate.',
      ],
    },
  },
}

// Reseñas de clientes: se cargan desde /admin (api/resenas.ts). Audio y foto llegan como URL.
export interface Resena {
  id?: string
  nombre: string
  instagram?: string // sin @
  foto?: string
  sabor?: string // id del sabor favorito
  texto: string
  audio?: string
  visible?: boolean
  ejemplo?: boolean
}

// Solo se ven con ?resenas=demo, para que Douglas vea cómo quedará la sección antes de tener las reales
export const RESENAS_DEMO: Resena[] = [
  { nombre: 'Nombre del cliente', instagram: 'maisondoreec', sabor: 'vanille', texto: 'Aquí va el comentario real del cliente sobre su sabor favorito. Este es un ejemplo de cómo se verá.', audio: '/audio/resena-ejemplo.m4a', ejemplo: true },
  { nombre: 'Nombre del cliente', instagram: 'maisondoreec', sabor: 'cacao', texto: 'Cada reseña lleva el nombre, el enlace a su Instagram para que se vea que es una persona real y, si lo envía, su audio.', ejemplo: true },
  { nombre: 'Nombre del cliente', instagram: 'maisondoreec', sabor: 'creme', texto: 'En la página principal se ven tres; con «Ver todas» se abren las demás (hasta unas veinte).', ejemplo: true },
  { nombre: 'Nombre del cliente', instagram: 'maisondoreec', sabor: 'brise', texto: 'Ejemplo de una cuarta reseña, visible al abrir todas.', ejemplo: true },
]
