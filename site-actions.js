// Registra las operaciones de QroReparto con el runtime del asistente.
// agent-manifest.json carga este módulo con "actions.module". Solo los nombres
// de "actions.agentTools" se vuelven herramientas website_<nombre>.
//
// book_delivery es la acción local (con los datos que el visitante ya dio en
// esta página) Y la escritura que el puente comparte con Mercado en Casa. En
// el puente, el visitante escribe sus datos en la ventana propia de
// QroReparto, así que al agente del socio nunca le llegan nombre, teléfono
// ni dirección: solo colonia, bolsas y referencia del pedido.
import { App } from "./script.js";

class SiteActions {
  static registerActions(actions) {
    actions.register(SiteActions.readStateAction());
    actions.register(SiteActions.quoteDeliveryAction());
    actions.register(SiteActions.bookDeliveryAction());
  }

  static readStateAction() {
    return {
      name: "get_delivery_state",
      description: "Read the delivery service today: date and time, covered neighborhoods with rates and estimated times, delivery hours, and the Mercado en Casa partner link. Also returns the interface language (es or en): answer in that language. Changes nothing. Call it before answering about zones, prices or hours.",
      effect: "read",
      inputSchema: { type: "object", properties: {}, additionalProperties: false },
      execute: SiteActions.readState,
    };
  }

  static readState() {
    return App.store.getState(App.page ? App.page.idioma : "es");
  }

  static quoteDeliveryAction() {
    return {
      name: "quote_delivery",
      description: "Quote a delivery from a neighborhood and an order size (number of bags, 1 to 10). Takes no personal data. Returns the price in MXN, the estimated time and the estimated arrival window (from the time now), plus the comparison with pickup at the market, which costs nothing for delivery; or that the neighborhood is not covered. Changes nothing. Call it before promising a price or a time.",
      effect: "read",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["colonia", "bolsas"],
        properties: {
          colonia: { type: "string", minLength: 1, maxLength: 80, description: "Neighborhood in Querétaro, such as Juriquilla or Centro." },
          bolsas: { type: "integer", minimum: 1, maximum: 10, description: "Approximate number of bags in the order." },
        },
      },
      execute: SiteActions.quoteDelivery,
    };
  }

  static quoteDelivery(args) {
    return App.store.quoteDelivery(args);
  }

  static bookDeliveryAction() {
    return {
      name: "book_delivery",
      description: "Book the demo delivery for a quoted neighborhood and order size. First ask for the visitor's name, phone and exact address, and quote the price and time with website_quote_delivery in the same turn. The browser asks the visitor to confirm. Returns the booking reference QR-XXXX and what was booked, never the visitor's details. Never charges.",
      effect: "irreversible",
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["colonia", "bolsas", "customerName", "phone", "address"],
        properties: {
          colonia: { type: "string", minLength: 1, maxLength: 80, description: "Neighborhood in Querétaro, from website_quote_delivery." },
          bolsas: { type: "integer", minimum: 1, maximum: 10, description: "Approximate number of bags in the order." },
          referenciaPedido: { type: "string", maxLength: 20, description: "The market order reference, such as MQ-4821, when the visitor has one." },
          customerName: { type: "string", minLength: 1, maxLength: 80, description: "The name the visitor gave." },
          phone: { type: "string", minLength: 10, maxLength: 15, description: "The phone number the visitor gave." },
          address: { type: "string", minLength: 1, maxLength: 200, description: "The exact delivery address the visitor gave." },
        },
      },
      execute: SiteActions.bookDelivery,
    };
  }

  static bookDelivery(args) {
    return App.store.bookDelivery(args);
  }
}

// El runtime llama a registerActions, exportado por el módulo.
export const registerActions = SiteActions.registerActions;
export { SiteActions };
