// Las acciones que QroReparto comparte con otros sitios agentes, a través
// de su puente. El build nombra este archivo en bridge/agent-manifest.json.
// Cuando el asistente de otro sitio llama a esta red, el puente lo carga en
// un marco oculto en este origen, que no tiene página. Solo los nombres de
// "actions.agentTools" del manifiesto llegan a los agentes del socio.
//
// Lecturas ("*"): solo datos públicos (zonas, tarifas, horarios), así que
// cualquier sitio agente del mundo podrá preguntar cuánto cuesta un reparto
// en Querétaro.
// Escritura (solo al origen exacto de Mercado en Casa, nunca "*"):
// book_delivery, por la ventana propia de QroReparto (book-window.js), donde
// el visitante escribe sus datos. Al chat del socio solo vuelve el folio.
import { DeliveryStore } from "../js/delivery-store.js";
import { BookWindow } from "./book-window.js";
// Para leer los datos que solo están en el HTML de la página.
import { trustedHtml } from "../runtime/trusted-types.js";

class BridgeActions {
  // Las lecturas públicas llegan a cualquier sitio del mundo.
  static EVERY_SITE = ["*"];

  // La página del sitio, para los datos que solo están en su HTML.
  static PAGE = new URL("../index.html", import.meta.url).href;

  static registerActions(actions) {
    actions.register(BridgeActions.readStateAction());
    actions.register(BridgeActions.quoteDeliveryAction());
    actions.register(BookWindow.definition());
  }

  static readStateAction() {
    return {
      name: "get_delivery_state",
      description: "Read the delivery service today: date and time, covered neighborhoods with rates and estimated times, delivery hours, and the Mercado en Casa partner link. Changes nothing. Call it before answering about zones, prices or hours.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        properties: {},
        additionalProperties: false,
      },
      execute: BridgeActions.readState,
    };
  }

  static async readState() {
    const page = await BridgeActions.readPage(BridgeActions.PAGE);
    return {
      ...DeliveryStore.publicState(),
      contacto: BridgeActions.fact(page.querySelector("#encuentranos")),
    };
  }

  static quoteDeliveryAction() {
    return {
      name: "quote_delivery",
      description: "Quote a delivery from a neighborhood and an order size (number of bags, 1 to 10). Takes no personal data. Returns the price in MXN, the estimated time and the estimated arrival window (from the time now), plus the comparison with pickup at the market, which costs nothing for delivery; or that the neighborhood is not covered. Changes nothing.",
      effect: "read",
      availability: "bridge",
      callerOrigins: BridgeActions.EVERY_SITE,
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["colonia", "bolsas"],
        properties: {
          colonia: { type: "string", minLength: 1, maxLength: 80, description: "Neighborhood in Querétaro, such as Juriquilla or Centro." },
          bolsas: { type: "integer", minimum: 1, maximum: 10, description: "Approximate number of bags in the order." },
        },
      },
      execute: BridgeActions.quoteDelivery,
    };
  }

  static quoteDelivery(args) {
    return new DeliveryStore().quoteDelivery(args);
  }

  static fact(element) {
    if (!element) return { text: "", links: [] };
    const links = [];
    for (const link of element.querySelectorAll("a")) {
      links.push({ text: link.textContent.replace(/\s+/g, " ").trim(), href: link.href });
    }
    return { text: element.textContent.replace(/\s+/g, " ").trim(), links };
  }

  static async readPage(url) {
    if (typeof DOMParser === "undefined") {
      throw new Error("Reading the site's page needs a browser.");
    }
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`The site's page answered ${response.status}.`);
    }
    const page = new DOMParser().parseFromString(trustedHtml(await response.text()), "text/html");
    const base = page.createElement("base");
    base.href = url;
    page.head.prepend(base);
    return page;
  }
}

export const registerActions = BridgeActions.registerActions;
export { BridgeActions };
