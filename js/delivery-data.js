// QroReparto — datos del reparto (ficticio, demostración).
// Mensajería local en bicicleta y moto, en Querétaro.
// Precios en MXN. Cotización por colonia y tamaño del pedido.

export const REPARTO = {
  nombre: "QroReparto",
  ciudad: "Querétaro, México",
  telefono: "(442) 765 4321",
  // Teléfono ficticio, solo para la demostración.
  mercado: {
    nombre: "Mercado en Casa",
    url: "https://coque6966.github.io/mercado-en-casa/",
    red: "https://coque6966.github.io/mercado-en-casa/mercado_en_casa",
  },
};

// Horario de reparto: 8:00–20:00, todos los días.
export const HORARIO_REPARTO = { abre: 8, cierra: 20 };

export const ZONAS = [
  { id: "centro", nombre: "Centro", alias: ["centro", "centro historico"], tarifa: 25, tiempoMin: 30, tiempoMax: 45, cubierto: true },
  { id: "juriquilla", nombre: "Juriquilla", alias: ["juriquilla"], tarifa: 45, tiempoMin: 45, tiempoMax: 60, cubierto: true },
  { id: "el-pueblito", nombre: "El Pueblito", alias: ["el pueblito", "pueblito"], tarifa: 40, tiempoMin: 45, tiempoMax: 60, cubierto: true },
  { id: "corregidora", nombre: "Corregidora", alias: ["corregidora"], tarifa: 50, tiempoMin: 60, tiempoMax: 75, cubierto: true },
  { id: "santa-rosa-jauregui", nombre: "Santa Rosa Jáuregui", alias: ["santa rosa jauregui", "santa rosa"], tarifa: null, tiempoMin: null, tiempoMax: null, cubierto: false },
];

export const STRINGS_REPARTO = {
  es: {
    tagline: "Reparto exprés en Querétaro.",
    hero: "Cotiza tu entrega por colonia y reserva en minutos. Bicicleta y moto, del mercado a tu casa.",
    cotizador: "Cotiza tu entrega",
    colonia: "Colonia",
    bolsas: "Bolsas (aprox.)",
    cotizar: "Cotizar",
    zonas: "Zonas y tarifas",
    horarios: "Horarios",
    horarioTexto: "Reparto todos los días de 8:00 a 20:00 (hora de Querétaro, America/Mexico_City)",
    reservar: "Reserva tu entrega",
    nombre: "Tu nombre",
    telefono: "Teléfono",
    direccion: "Dirección exacta",
    referencia: "Folio del pedido del mercado (si tienes)",
    confirmarReserva: "Confirmar reserva demo",
    avisoDemo: "Reservas de demostración: no se cobra ni se envía nada real.",
    asistente: "Pregúntale a QroReparto",
    asistenteTexto: "El asistente te dice a qué colonias llegamos, cuánto cuesta y cuánto tarda, y reserva tu entrega demo. Para hablar necesita tu propia clave de OpenRouter, Gemini, Groq u Otari (la pones tú en ⚙ AI model settings; Otari puede requerir facturación, no es gratis).",
    asistenteNota: "Tu clave se guarda en tu navegador y se envía solo al proveedor de IA que elijas; este sitio estático no tiene un servidor que la reciba. Tus mensajes y los datos que lee esta página también van a ese proveedor. Tú confirmas todo lo que no se puede deshacer antes de que pase.",
    pie: "Sitio de demostración para el Open Agentic Web Challenge. Código abierto (MIT). Precios en MXN. Nada de lo que pidas aquí es una entrega real.",
    noCubierto: "Por ahora no llegamos ahí.",
    manualCta: "Cotizar sin clave de IA",
    manualNota: "Sin clave puedes cotizar y reservar la entrega demo a mano.",
    datosFicticios: "Datos ficticios de demostración: teléfono, zonas, tarifas y tiempos no son reales.",
    horarioAbierto: "Reparto abierto ahora según la hora de Querétaro (America/Mexico_City).",
    horarioCerrado: "Fuera del horario de reparto según la hora de Querétaro (America/Mexico_City). Puedes cotizar la demo; la reserva demo se confirma de 8:00 a 20:00.",
    santaRosaAviso: "Aviso temprano: por ahora no llegamos a Santa Rosa Jáuregui. Elige otra colonia para cotizar o reservar.",
    precargado: "Precargamos tu folio y bolsas desde Mercado en Casa. Revisa la colonia antes de reservar.",
  },
  en: {
    tagline: "Express delivery in Querétaro.",
    hero: "Quote your delivery by neighborhood and book in minutes. Bike and motorbike, from the market to your home.",
    cotizador: "Quote your delivery",
    colonia: "Neighborhood",
    bolsas: "Bags (approx.)",
    cotizar: "Quote",
    zonas: "Zones and rates",
    horarios: "Hours",
    horarioTexto: "Delivery every day 8:00–20:00 (Querétaro time, America/Mexico_City)",
    reservar: "Book your delivery",
    nombre: "Your name",
    telefono: "Phone",
    direccion: "Exact address",
    referencia: "Market order number (if you have one)",
    confirmarReserva: "Confirm demo booking",
    avisoDemo: "Demo bookings: nothing is charged and nothing is really delivered.",
    asistente: "Ask QroReparto",
    asistenteTexto: "The assistant tells you which neighborhoods we cover, what it costs and how long it takes, and books your demo delivery. To chat it needs your own OpenRouter, Gemini, Groq or Otari key (you add it in ⚙ AI model settings; Otari may require billing — it is not free).",
    asistenteNota: "Your key stays in your browser and is sent only to the AI provider you choose; this static site has no server to receive it. Your messages and the data this page reads also go to that provider. You confirm anything that cannot be undone before it happens.",
    pie: "Demo site for the Open Agentic Web Challenge. Open source (MIT). Prices in MXN. Nothing you order here is a real delivery.",
    noCubierto: "We do not deliver there yet.",
    manualCta: "Quote manually — no AI key needed",
    manualNota: "Without a key you can quote and book the demo delivery manually.",
    datosFicticios: "Fictitious demo data: the phone, zones, rates, and times are not real.",
    horarioAbierto: "Delivery is open now in Querétaro time (America/Mexico_City).",
    horarioCerrado: "Outside delivery hours in Querétaro time (America/Mexico_City). You can quote the demo; demo bookings are confirmed from 8:00 to 20:00.",
    santaRosaAviso: "Early heads-up: we do not deliver to Santa Rosa Jáuregui yet. Choose another neighborhood to quote or book.",
    precargado: "We prefilled your order number and bags from Mercado en Casa. Check the neighborhood before booking.",
  },
};
