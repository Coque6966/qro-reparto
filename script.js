// QroReparto — página: cotizador, zonas y reserva manual.
// La página, el asistente (site-actions.js) y la ventana de reserva del
// puente (bridge/book-window.js) usan el mismo App.store, así que todos
// siguen las mismas reglas. Sin el asistente, el cotizador y la reserva
// manual siguen sirviendo.

import { DeliveryStore } from "./js/delivery-store.js";
import { ZONAS, STRINGS_REPARTO } from "./js/delivery-data.js";

export class App {
  static store = new DeliveryStore();
  static page = null;

  constructor() {
    this.store = App.store;
    this.idioma = App.savedLanguage();
  }

  static savedLanguage() {
    try {
      return localStorage.getItem("reparto-idioma") === "en" ? "en" : "es";
    } catch {
      return "es";
    }
  }

  static saveLanguage(idioma) {
    try {
      localStorage.setItem("reparto-idioma", idioma);
    } catch {
      // Sin almacenamiento, el idioma solo dura esta visita.
    }
  }

  t(key) {
    return STRINGS_REPARTO[this.idioma][key];
  }

  static element(tag, text, className) {
    const node = document.createElement(tag);
    if (text !== undefined) node.textContent = text;
    if (className) node.className = className;
    return node;
  }

  start() {
    document.documentElement.lang = this.idioma;
    this.applyLanguage();
    document.querySelector("#lang-es").addEventListener("click", () => this.setLanguage("es"));
    document.querySelector("#lang-en").addEventListener("click", () => this.setLanguage("en"));
    document.querySelector("#quote-form").addEventListener("submit", this.onQuote.bind(this));
    document.querySelector("#booking-form").addEventListener("submit", this.onBook.bind(this));
    document.querySelector("#booking-form").addEventListener("input", (e) => e.target.setCustomValidity(""));
    this.renderZones();
  }

  setLanguage(idioma) {
    this.idioma = idioma;
    App.saveLanguage(idioma);
    document.documentElement.lang = idioma;
    this.applyLanguage();
    this.renderZones();
  }

  applyLanguage() {
    for (const [key, value] of Object.entries(STRINGS_REPARTO[this.idioma])) {
      for (const node of document.querySelectorAll(`[data-i18n="${key}"]`)) {
        node.textContent = value;
      }
      for (const node of document.querySelectorAll(`[data-i18n-ph="${key}"]`)) {
        node.setAttribute("placeholder", value);
      }
    }
    document.querySelector("#lang-es").setAttribute("aria-pressed", String(this.idioma === "es"));
    document.querySelector("#lang-en").setAttribute("aria-pressed", String(this.idioma === "en"));
  }

  renderZones() {
    const body = document.querySelector("#zones-body");
    body.replaceChildren();
    for (const zona of ZONAS) {
      const row = App.element("tr");
      row.append(App.element("td", zona.nombre));
      row.append(App.element("td", zona.cubierto ? DeliveryStore.money(zona.tarifa) : this.t("noCubierto")));
      row.append(App.element("td", zona.cubierto ? `${zona.tiempoMin}–${zona.tiempoMax} min` : "—"));
      body.append(row);
    }
  }

  onQuote(event) {
    event.preventDefault();
    const result = this.store.quoteDelivery({
      colonia: document.querySelector("#colonia").value,
      bolsas: Number(document.querySelector("#bolsas").value),
    });
    const out = document.querySelector("#quote-result");
    if (!result.ok) {
      out.textContent = result.reason;
      return;
    }
    out.textContent = result.cubierto
      ? `${result.colonia}: ${result.tarifaTexto}, llega en ${result.tiempoTexto}${result.llegaEntreTexto ? ` (entre las ${result.llegaEntreTexto})` : ""}.`
      : result.motivo;
  }

  getState() {
    return this.store.getState(this.idioma);
  }

  onBook(event) {
    event.preventDefault();
    const form = document.querySelector("#booking-form");
    const result = this.store.bookDelivery({
      colonia: document.querySelector("#book-colonia").value,
      bolsas: Number(document.querySelector("#book-bolsas").value),
      referenciaPedido: document.querySelector("#referencia").value,
      customerName: document.querySelector("#customer-name").value,
      phone: document.querySelector("#phone").value,
      address: document.querySelector("#address").value,
    });
    if (!result.ok) {
      const fieldMap = { customerName: "#customer-name", phone: "#phone", address: "#address", colonia: "#book-colonia", bolsas: "#book-bolsas" };
      const selector = fieldMap[result.field];
      if (selector) {
        const field = document.querySelector(selector);
        field.setCustomValidity(result.reason);
        form.reportValidity();
      } else {
        document.querySelector("#booking-status").textContent = result.reason;
      }
      return;
    }
    const reserva = result.reserva;
    document.querySelector("#booking-summary").textContent =
      `${this.idioma === "es" ? "Reserva lista" : "Booking ready"}: ${result.resumen}`;
    document.querySelector("#booking-confirmation").hidden = false;
    form.reset();
    document.querySelector("#booking-confirmation").focus();
  }
}

// Arranca solo en la página de QroReparto. En Node (tests) no hay document.
if (typeof document !== "undefined" && document.querySelector("#quote-form")) {
  App.page = new App();
  App.page.start();
}
