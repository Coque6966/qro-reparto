// QroReparto — lógica del reparto, sin DOM.
// La página (script.js), las acciones del asistente (site-actions.js) y la
// ventana de reserva del puente (bridge/book-window.js) usan este mismo
// DeliveryStore, así que todos siguen las mismas reglas.
//
// Regla de privacidad: el chat y las peticiones entre sitios NUNCA llevan
// nombre, teléfono ni dirección. Esos datos solo se escriben en la ventana
// propia de QroReparto (o en su propio formulario), nunca pasan por el agente.
import { REPARTO, HORARIO_REPARTO, ZONAS } from "./delivery-data.js";

export class DeliveryStore {
  static fixedNow = null;

  static TIME_ZONE = "America/Mexico_City";

  static now() {
    return DeliveryStore.fixedNow === null ? new Date() : new Date(DeliveryStore.fixedNow);
  }

  // Hora de pared en Querétaro (America/Mexico_City), no la del visitante.
  // Con fixedNow de tests esa hora ya es la de pared.
  static localParts(now = DeliveryStore.now()) {
    if (typeof DeliveryStore.fixedNow === "string" && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(DeliveryStore.fixedNow)) {
      const m = DeliveryStore.fixedNow.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/);
      if (m) {
        const utc = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5]));
        return { year: +m[1], month: +m[2], day: +m[3], weekday: utc.getUTCDay(), hour: +m[4], minute: +m[5] };
      }
    }
    const parts = new Intl.DateTimeFormat("en-US", {
      timeZone: DeliveryStore.TIME_ZONE, weekday: "short", year: "numeric", month: "2-digit",
      day: "2-digit", hour: "2-digit", minute: "2-digit", hourCycle: "h23",
    }).formatToParts(now);
    const get = (type) => parts.find((p) => p.type === type)?.value;
    const weekdays = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
    return {
      year: Number(get("year")), month: Number(get("month")), day: Number(get("day")),
      weekday: weekdays[get("weekday")], hour: Number(get("hour")) % 24, minute: Number(get("minute")),
    };
  }

  static money(n) {
    return `$${Math.round(n)}`;
  }

  static refusal(reason, field) {
    return { ok: false, reason, field };
  }

  // Quita acentos y espacios para comparar colonias ("Jáuregui" = "jauregui").
  static normalize(texto) {
    return String(texto || "").trim().toLowerCase()
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  static findZone(colonia) {
    const q = DeliveryStore.normalize(colonia);
    if (!q) return null;
    for (const zona of ZONAS) {
      if (DeliveryStore.normalize(zona.nombre) === q) return zona;
      if (zona.alias.some((a) => DeliveryStore.normalize(a) === q)) return zona;
    }
    // Tolerancia a erratas: si no hay coincidencia exacta, aceptar la zona
    // cuyo nombre o alias se parezca más, con 2 cambios de letra como
    // máximo ("Juriquila" → Juriquilla). Con menos de 4 letras no se adivina.
    if (q.length < 4) return null;
    let mejor = null;
    let mejorDistancia = 3;
    for (const zona of ZONAS) {
      const candidatos = [zona.nombre, ...zona.alias];
      for (const candidato of candidatos) {
        const d = DeliveryStore.levenshtein(q, DeliveryStore.normalize(candidato));
        if (d < mejorDistancia) {
          mejorDistancia = d;
          mejor = zona;
        }
      }
    }
    return mejor;
  }

  // Distancia de edición entre dos textos (cuántas letras hay que cambiar,
  // quitar o poner para pasar de uno a otro). Sin dependencias.
  static levenshtein(a, b) {
    const m = a.length;
    const n = b.length;
    if (!m) return n;
    if (!n) return m;
    let prev = Array.from({ length: n + 1 }, (_, j) => j);
    for (let i = 1; i <= m; i += 1) {
      const cur = [i];
      for (let j = 1; j <= n; j += 1) {
        cur[j] = Math.min(
          prev[j] + 1,
          cur[j - 1] + 1,
          prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1),
        );
      }
      prev = cur;
    }
    return prev[n];
  }

  static zoneState(zona) {
    return {
      id: zona.id,
      colonia: zona.nombre,
      cubierto: zona.cubierto,
      tarifa: zona.tarifa,
      tarifaTexto: zona.cubierto ? `${DeliveryStore.money(zona.tarifa)} MXN` : null,
      tiempoMin: zona.tiempoMin,
      tiempoMax: zona.tiempoMax,
      tiempoTexto: zona.cubierto ? `${zona.tiempoMin}–${zona.tiempoMax} minutos` : null,
    };
  }

  static today() {
    const now = DeliveryStore.now();
    const local = DeliveryStore.localParts(now);
    const pad = (n) => String(n).padStart(2, "0");
    const fixed = typeof DeliveryStore.fixedNow === "string" && !/[zZ]|[+-]\d{2}:?\d{2}$/.test(DeliveryStore.fixedNow);
    return {
      date: `${local.year}-${pad(local.month)}-${pad(local.day)}`,
      day: new Intl.DateTimeFormat("es-MX", {
        weekday: "long", month: "short", day: "numeric", year: "numeric",
        timeZone: fixed ? "UTC" : DeliveryStore.TIME_ZONE,
      }).format(fixed ? new Date(Date.UTC(local.year, local.month - 1, local.day, local.hour, local.minute)) : now),
      time: `${pad(local.hour)}:${pad(local.minute)}`,
      timeZone: DeliveryStore.TIME_ZONE,
    };
  }

  static openNow(now = DeliveryStore.now()) {
    const local = DeliveryStore.localParts(now);
    const hora = local.hour + local.minute / 60;
    if (hora >= HORARIO_REPARTO.abre && hora < HORARIO_REPARTO.cierra) return { abierto: true };
    return { abierto: false, motivo: "El reparto es de 8:00 a 20:00 (hora de Querétaro, America/Mexico_City). Fuera de horario puedes cotizar la demo." };
  }

  constructor() {
    this.bookingCount = 0;
    this.latestBooking = null;
  }

  // Estado para el asistente: incluye el idioma activo de la interfaz
  // (es o en), como hace el mercado, para que el agente responda en él.
  getState(idioma = "es") {
    return {
      ok: true,
      hoy: DeliveryStore.today(),
      idioma,
      reparto: {
        nombre: REPARTO.nombre,
        telefono: REPARTO.telefono,
        horarios: "Todos los días de 8:00 a 20:00 (America/Mexico_City)",
        mercado: { nombre: REPARTO.mercado.nombre, url: REPARTO.mercado.url },
      },
      zonas: ZONAS.map((z) => DeliveryStore.zoneState(z)),
      ultimaReserva: this.latestBooking === null ? null : JSON.parse(JSON.stringify(this.latestBooking)),
    };
  }

  static publicState() {
    return {
      ok: true,
      hoy: DeliveryStore.today(),
      reparto: {
        nombre: REPARTO.nombre,
        telefono: REPARTO.telefono,
        horarios: "Todos los días de 8:00 a 20:00 (America/Mexico_City)",
        mercado: { nombre: REPARTO.mercado.nombre, url: REPARTO.mercado.url },
      },
      zonas: ZONAS.map((z) => DeliveryStore.zoneState(z)),
    };
  }

  // Hora estimada de llegada: ahora + tiempo mínimo/máximo, en "HH:MM–HH:MM".
  // Solo vale dentro del horario de reparto; fuera de él, no se promete hora.
  static arrivalWindow(tiempoMin, tiempoMax, now = DeliveryStore.now()) {
    if (!DeliveryStore.openNow(now).abierto) return { llegaEntre: null, llegaEntreTexto: null };
    const pad = (n) => String(n).padStart(2, "0");
    const local = DeliveryStore.localParts(now);
    const hora = (minutos) => {
      const total = (local.hour * 60 + local.minute + minutos) % (24 * 60);
      return `${pad(Math.floor(total / 60))}:${pad(total % 60)}`;
    };
    return { llegaEntre: [hora(tiempoMin), hora(tiempoMax)], llegaEntreTexto: `${hora(tiempoMin)}–${hora(tiempoMax)}` };
  }

  // Cotizar: solo colonia y tamaño del pedido. Sin datos personales.
  // Además del precio y el tiempo, devuelve la hora estimada de llegada y
  // la comparación con recoger en el mercado (que no cuesta reparto), para
  // que el asistente compare de verdad en vez de soltar una tarifa sola.
  quoteDelivery({ colonia = "", bolsas = 1 } = {}) {
    const zona = DeliveryStore.findZone(colonia);
    if (!zona) {
      const cubiertas = ZONAS.filter((z) => z.cubierto).map((z) => z.nombre).join(", ");
      return DeliveryStore.refusal(`No conozco la colonia "${colonia}". Cubrimos: ${cubiertas}.`, "colonia");
    }
    if (!Number.isInteger(bolsas) || bolsas < 1 || bolsas > 10) {
      return DeliveryStore.refusal("Dime cuántas bolsas, de 1 a 10.", "bolsas");
    }
    if (!zona.cubierto) {
      return {
        ok: true,
        colonia: zona.nombre,
        cubierto: false,
        motivo: `QroReparto no llega a ${zona.nombre} por ahora; llega hasta Juriquilla y El Pueblito.`,
      };
    }
    const llegada = DeliveryStore.arrivalWindow(zona.tiempoMin, zona.tiempoMax);
    return {
      ok: true,
      colonia: zona.nombre,
      cubierto: true,
      bolsas,
      tarifa: zona.tarifa,
      tarifaTexto: `${DeliveryStore.money(zona.tarifa)} MXN`,
      tiempoMin: zona.tiempoMin,
      tiempoMax: zona.tiempoMax,
      tiempoTexto: `${zona.tiempoMin}–${zona.tiempoMax} minutos`,
      llegaEntre: llegada.llegaEntre,
      llegaEntreTexto: llegada.llegaEntreTexto,
      notaHorario: llegada.llegaEntreTexto === null
        ? "Fuera del horario de reparto (8:00–20:00, hora de Querétaro, America/Mexico_City): esta cotización demo vale dentro del horario."
        : null,
      comparacion: {
        domicilio: {
          costo: zona.tarifa,
          costoTexto: `${DeliveryStore.money(zona.tarifa)} MXN`,
          tiempoTexto: `${zona.tiempoMin}–${zona.tiempoMax} minutos`,
          llegaEntreTexto: llegada.llegaEntreTexto,
        },
        recoger: {
          costo: 0,
          costoTexto: "$0 MXN",
          nota: "Recoger en Mercado La Canasta no tiene costo de reparto.",
        },
      },
    };
  }

  static checkBags(bolsas) {
    if (!Number.isInteger(bolsas) || bolsas < 1 || bolsas > 10) {
      return DeliveryStore.refusal("Dime cuántas bolsas, de 1 a 10.", "bolsas");
    }
    return null;
  }

  // Comprobación de solo lectura de la reserva: la usa el diálogo de
  // confirmación (y la ventana del puente) antes de ejecutar nada.
  checkBooking(detalles = {}) {
    const zona = DeliveryStore.findZone(detalles.colonia);
    if (!zona) {
      return DeliveryStore.refusal(`No conozco la colonia "${detalles.colonia}".`, "colonia");
    }
    if (!zona.cubierto) {
      return DeliveryStore.refusal(`QroReparto no llega a ${zona.nombre} por ahora.`, "colonia");
    }
    const bags = DeliveryStore.checkBags(detalles.bolsas);
    if (bags !== null) return bags;
    const nombre = String(detalles.customerName || "").trim();
    if (!nombre) return DeliveryStore.refusal("Dime tu nombre para la entrega.", "customerName");
    if (nombre.length > 80) return DeliveryStore.refusal("El nombre es muy largo (máximo 80 caracteres).", "customerName");
    const digitos = String(detalles.phone || "").replace(/\D/g, "");
    if (digitos.length < 10 || digitos.length > 15) {
      return DeliveryStore.refusal("Dime un teléfono válido, de 10 a 15 dígitos.", "phone");
    }
    const direccion = String(detalles.address || "").trim();
    if (!direccion) return DeliveryStore.refusal("Dime la dirección exacta de entrega.", "address");
    if (direccion.length > 200) return DeliveryStore.refusal("La dirección es muy larga (máximo 200 caracteres).", "address");
    const abierto = DeliveryStore.openNow();
    if (!abierto.abierto) return DeliveryStore.refusal(abierto.motivo, "horario");
    return {
      ok: true,
      colonia: zona.nombre,
      bolsas: detalles.bolsas,
      tarifa: zona.tarifa,
      tarifaTexto: `${DeliveryStore.money(zona.tarifa)} MXN`,
      tiempoMin: zona.tiempoMin,
      tiempoMax: zona.tiempoMax,
      tiempoTexto: `${zona.tiempoMin}–${zona.tiempoMax} minutos`,
      nombre,
      telefono: String(detalles.phone).trim(),
      direccion,
      referenciaPedido: String(detalles.referenciaPedido || "").trim(),
    };
  }

  // Reserva demo: no se cobra, no se envía a ningún lado, se borra al recargar.
  bookDelivery(detalles = {}) {
    const check = this.checkBooking(detalles);
    if (!check.ok) return check;
    this.bookingCount += 1;
    const llegada = DeliveryStore.arrivalWindow(check.tiempoMin, check.tiempoMax);
    const reserva = {
      folio: `QR-${7730 + (this.bookingCount - 1)}`,
      colonia: check.colonia,
      bolsas: check.bolsas,
      tarifa: check.tarifa,
      tarifaTexto: check.tarifaTexto,
      tiempoMin: check.tiempoMin,
      tiempoMax: check.tiempoMax,
      tiempoTexto: check.tiempoTexto,
      llegaEntreTexto: llegada.llegaEntreTexto,
      // Sin cliente, teléfono ni dirección: el nombre ya lo tiene el modelo
      // por el chat y no necesita volver en el resultado de la herramienta.
      referenciaPedido: check.referenciaPedido || null,
      estado: "demo",
      fecha: DeliveryStore.now().toISOString(),
    };
    this.latestBooking = reserva;
    // Lo que vuelve al chat: solo el folio y lo hecho, nunca los datos
    // personales que el visitante escribió (ni el nombre).
    return {
      ok: true,
      reserva: JSON.parse(JSON.stringify(reserva)),
      resumen: `Entrega ${reserva.folio} a ${reserva.colonia}, ${reserva.bolsas} bolsas, ${reserva.tarifaTexto}, llega en ${reserva.tiempoTexto}${reserva.llegaEntreTexto ? ` (entre las ${reserva.llegaEntreTexto})` : ""}.`,
    };
  }
}
