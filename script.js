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

  // Idioma compartido con Mercado en Casa (mismo origen en GitHub Pages):
  // ?lang=en|es manda, luego la clave compartida, luego la clave vieja de
  // este sitio y al final navigator.language.
  static savedLanguage() {
    try {
      const query = new URLSearchParams(location.search).get("lang");
      if (query === "en" || query === "es") return query;
    } catch { /* Sin location (tests), sigue con lo guardado. */ }
    try {
      const shared = localStorage.getItem("coque-idioma");
      if (shared === "en" || shared === "es") return shared;
      const legacy = localStorage.getItem("reparto-idioma");
      if (legacy === "en" || legacy === "es") return legacy;
    } catch { /* Sin almacenamiento, decide el navegador. */ }
    try {
      const preferred = navigator.languages?.[0] || navigator.language || "";
      return preferred.toLowerCase().startsWith("en") ? "en" : "es";
    } catch {
      return "es";
    }
  }

  static saveLanguage(idioma) {
    try {
      localStorage.setItem("coque-idioma", idioma);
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
    // Cotización y reserva siempre dicen lo mismo: cambiar una sincroniza
    // la otra, y Santa Rosa avisa en cuanto se elige, sin esperar al envío.
    for (const selector of ["#colonia", "#bolsas"]) {
      document.querySelector(selector).addEventListener("change", () => this.syncForms("quote"));
      document.querySelector(selector).addEventListener("input", () => this.syncForms("quote"));
    }
    for (const selector of ["#book-colonia", "#book-bolsas"]) {
      document.querySelector(selector).addEventListener("change", () => this.syncForms("book"));
      document.querySelector(selector).addEventListener("input", () => this.syncForms("book"));
    }
    this.preloadFromQuery();
    this.syncForms("quote");
    this.renderZones();
  }

  setLanguage(idioma) {
    this.idioma = idioma;
    App.saveLanguage(idioma);
    try {
      const url = new URL(location.href);
      url.searchParams.set("lang", idioma);
      history.replaceState(null, "", url);
    } catch { /* La URL solo es una ayuda para compartir el idioma. */ }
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
    for (const link of document.querySelectorAll(".partner-link")) {
      const url = new URL(link.href);
      url.searchParams.set("lang", this.idioma);
      link.href = url.href;
    }
    this.renderHorario();
    this.renderSantaRosa();
    const preload = document.querySelector("#preload-status");
    if (preload && !preload.hidden) preload.textContent = this.t("precargado");
  }

  renderHorario() {
    const node = document.querySelector("#horario-estado");
    if (!node) return;
    node.textContent = this.t(DeliveryStore.openNow().abierto ? "horarioAbierto" : "horarioCerrado");
  }

  // Traspaso desde Mercado en Casa: ?folio=MQ-4821&bolsas=3 (y colonia si
  // viene y es una opción válida). Solo precarga; no reserva nada.
  preloadFromQuery() {
    let params;
    try { params = new URLSearchParams(location.search); } catch { return; }
    const folio = (params.get("folio") || params.get("referencia") || "").trim().slice(0, 20);
    const bolsas = Number(params.get("bolsas"));
    const colonia = params.get("colonia") || "";
    let precargado = false;
    if (folio) {
      document.querySelector("#referencia").value = folio;
      precargado = true;
    }
    if (Number.isInteger(bolsas) && bolsas >= 1 && bolsas <= 10) {
      document.querySelector("#bolsas").value = String(bolsas);
      document.querySelector("#book-bolsas").value = String(bolsas);
      precargado = true;
    }
    const options = [...document.querySelector("#colonia").options].map((o) => o.value);
    if (options.includes(colonia)) {
      document.querySelector("#colonia").value = colonia;
      document.querySelector("#book-colonia").value = colonia;
    }
    if (precargado) {
      const node = document.querySelector("#preload-status");
      node.textContent = this.t("precargado");
      node.hidden = false;
    }
  }

  syncForms(source) {
    const quoteColonia = document.querySelector("#colonia");
    const quoteBolsas = document.querySelector("#bolsas");
    const bookColonia = document.querySelector("#book-colonia");
    const bookBolsas = document.querySelector("#book-bolsas");
    if (!quoteColonia || !bookColonia) return;
    if (source === "book") {
      quoteColonia.value = bookColonia.value;
      quoteBolsas.value = bookBolsas.value;
    } else {
      bookColonia.value = quoteColonia.value;
      bookBolsas.value = quoteBolsas.value;
    }
    this.renderSantaRosa();
  }

  renderSantaRosa() {
    const colonia = document.querySelector("#colonia")?.value;
    const bookColonia = document.querySelector("#book-colonia")?.value;
    for (const [selector, value] of [["#santa-rosa-aviso", colonia], ["#santa-rosa-reserva-aviso", bookColonia]]) {
      const node = document.querySelector(selector);
      if (!node) continue;
      const show = value === "Santa Rosa Jáuregui";
      node.textContent = show ? this.t("santaRosaAviso") : "";
      node.hidden = !show;
    }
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
    this.syncForms("quote");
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
      ? `${result.colonia}: ${result.tarifaTexto}, ${this.idioma === "es" ? "llega en" : "arrives in"} ${result.tiempoTexto}${result.llegaEntreTexto ? ` (${this.idioma === "es" ? "entre las" : "between"} ${result.llegaEntreTexto})` : ""}.${result.notaHorario ? ` ${this.idioma === "es" ? result.notaHorario : "Outside delivery hours (8:00–20:00 Querétaro time): this quote applies during delivery hours."}` : ""}`
      : result.motivo;
    this.syncForms("quote");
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
    // Limpia solo los datos personales; colonia, bolsas y folio quedan
    // sincronizados con la cotización para que no se pierda el traspaso.
    for (const selector of ["#customer-name", "#phone", "#address"]) {
      document.querySelector(selector).value = "";
    }
    this.syncForms("book");
    document.querySelector("#booking-confirmation").focus();
  }
}

// Arranca solo en la página de QroReparto. En Node (tests) no hay document.
if (typeof document !== "undefined" && document.querySelector("#quote-form")) {
  App.page = new App();
  App.page.start();
}
