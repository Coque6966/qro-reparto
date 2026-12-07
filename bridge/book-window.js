// La reserva que QroReparto comparte con Mercado en Casa.
// bridge-actions.js la registra.
//
// La escritura de un socio corre en una ventana de este sitio que el
// visitante ve, no en la página del socio. Este módulo muestra ahí qué va a
// pasar y un formulario para los datos del visitante, con la hoja de estilos
// del sitio. El asistente que llama recibe solo la referencia y lo hecho,
// nunca lo que el visitante escribió.
//
// La ventana arranca un store fresco, como una página nueva, así que no ve
// lo que el visitante hizo en la página del mercado. Sin servidor, la reserva
// solo vive en esta ventana: es una demostración.
import { DeliveryStore } from "../js/delivery-store.js";

export class BookWindow {
  // Solo Mercado en Casa puede hacer esta reserva. Nunca "*".
  static CALLERS = [
    "https://coque6966.github.io",
  ];

  // Los datos del visitante, que los agentes nunca ven.
  static FIELDS = [
    { name: "customerName", label: "Nombre", type: "text", autocomplete: "name", maxLength: 80 },
    { name: "phone", label: "Teléfono", type: "tel", autocomplete: "tel", maxLength: 15 },
    { name: "address", label: "Dirección exacta", type: "text", autocomplete: "street-address", maxLength: 200 },
  ];

  static SITE_NAME = "QroReparto";

  static CONFIRM_LABEL = "Reservar la entrega";

  static definition() {
    return {
      name: "book_delivery",
      description: "Book the demo delivery in one call. Call website_quote_delivery first and use its neighborhood and bag count. A window opens on this site, where the visitor checks it and types their own name, phone and address, so never ask for them. It returns only once the visitor has confirmed or cancelled there: with ok true, it is done and the window has closed. Returns the reference QR-XXXX and what was done, or ok false with the site's reason, such as the visitor cancelling.",
      effect: "irreversible",
      availability: "bridge",
      callerOrigins: BookWindow.CALLERS,
      confirmsInWindow: true,
      // Solo lo que el agente sabe: colonia, bolsas y referencia del pedido
      // del mercado. Nunca nombres, teléfonos ni direcciones.
      inputSchema: {
        type: "object",
        additionalProperties: false,
        required: ["colonia", "bolsas"],
        properties: {
          colonia: { type: "string", minLength: 1, maxLength: 80, description: "Neighborhood in Querétaro, from website_quote_delivery." },
          bolsas: { type: "integer", minimum: 1, maximum: 10, description: "Approximate number of bags in the order." },
          referenciaPedido: { type: "string", maxLength: 20, description: "The market order reference, such as MQ-4821, when there is one." },
        },
      },
      execute: BookWindow.start,
    };
  }

  static start(args, context) {
    const store = new DeliveryStore();
    // Una petición que el sitio rechazaría no abre formulario: solo el motivo.
    const quote = store.quoteDelivery({ colonia: args.colonia, bolsas: args.bolsas });
    if (!quote.ok || !quote.cubierto) {
      return { ok: false, reason: quote.ok ? quote.motivo : quote.reason };
    }
    const state = {
      store,
      request: args,
      quote,
      caller: BookWindow.hostOf(context?.callerOrigin),
      done: false,
    };
    return new Promise(BookWindow.showForm.bind(null, state));
  }

  static showForm(state, resolve) {
    state.resolve = resolve;
    document.title = BookWindow.SITE_NAME;
    BookWindow.addStyles();
    const box = BookWindow.element("main", "");
    box.append(
      BookWindow.intro(state),
      BookWindow.summaryCard(state),
      BookWindow.form(state, box),
    );
    document.body.append(BookWindow.header(), box);
    state.form.elements[BookWindow.FIELDS[0].name].focus();
  }

  static addStyles() {
    const sheet = document.createElement("link");
    sheet.rel = "stylesheet";
    sheet.href = new URL("../styles.css", import.meta.url).href;
    document.head.append(sheet);
  }

  static header() {
    const header = document.createElement("header");
    header.append(BookWindow.element("span", BookWindow.SITE_NAME, "brand"));
    return header;
  }

  static intro(state) {
    const intro = BookWindow.element("section", "", "intro");
    intro.append(
      BookWindow.element("h1", "Reserva tu entrega"),
      BookWindow.element("p", `El asistente de ${state.caller} nos pidió hacer esta entrega. Escribe tus datos aquí, no en el chat. Cuando confirmes, su chat recibe el folio y lo hecho, no tus datos.`),
    );
    return intro;
  }

  static summaryCard(state) {
    const card = BookWindow.element("section", "", "panel");
    card.setAttribute("aria-label", "Lo que vas a confirmar");
    const q = state.quote;
    card.append(BookWindow.element("p", `Entrega a ${q.colonia}, ${q.bolsas} bolsas.`));
    card.append(BookWindow.element("p", `Precio: ${q.tarifaTexto}. Llega en ${q.tiempoTexto}.`));
    if (state.request.referenciaPedido) {
      card.append(BookWindow.element("p", `Pedido del mercado: ${state.request.referenciaPedido}.`));
    }
    card.append(BookWindow.element("p", "Reserva de demostración: no se cobra ni se envía nada real."));
    return card;
  }

  static form(state, box) {
    const form = BookWindow.element("form", "", "panel");
    form.noValidate = true;
    state.form = form;
    state.messages = {};
    state.messages.request = BookWindow.message("request");
    state.messages.request.setAttribute("role", "alert");
    const fieldset = document.createElement("fieldset");
    fieldset.append(BookWindow.element("legend", "Tus datos"));
    for (const field of BookWindow.FIELDS) {
      fieldset.append(BookWindow.field(state, field));
    }
    const confirmButton = BookWindow.element("button", BookWindow.CONFIRM_LABEL);
    confirmButton.type = "submit";
    const cancelButton = BookWindow.element("button", "Cancelar", "secondary");
    cancelButton.type = "button";
    const actions = BookWindow.element("div", "", "actions");
    actions.append(confirmButton, cancelButton);
    form.append(state.messages.request, fieldset, actions);
    form.addEventListener("submit", BookWindow.submit.bind(null, state, box));
    cancelButton.addEventListener("click", BookWindow.cancel.bind(null, state, box));
    return form;
  }

  static field(state, field) {
    const id = `write-${field.name}`;
    const wrap = BookWindow.element("div", "", "field");
    const label = BookWindow.element("label", field.label);
    label.htmlFor = id;
    const input = document.createElement("input");
    input.id = id;
    input.name = field.name;
    input.type = field.type;
    input.autocomplete = field.autocomplete;
    input.maxLength = field.maxLength;
    input.required = true;
    state.messages[field.name] = BookWindow.message(field.name);
    input.setAttribute("aria-describedby", state.messages[field.name].id);
    wrap.append(label, input, state.messages[field.name]);
    return wrap;
  }

  static submit(state, box, event) {
    event.preventDefault();
    if (state.done) return;
    const details = {};
    for (const field of BookWindow.FIELDS) {
      details[field.name] = state.form.elements[field.name].value;
    }
    const errors = BookWindow.detailErrors(state, details);
    BookWindow.showErrors(state, errors);
    if (Object.keys(errors).length > 0) return;
    const done = state.store.bookDelivery({
      colonia: state.request.colonia,
      bolsas: state.request.bolsas,
      referenciaPedido: state.request.referenciaPedido || "",
      customerName: details.customerName,
      phone: details.phone,
      address: details.address,
    });
    if (!done.ok) {
      state.messages.request.textContent = done.reason;
      state.messages.request.hidden = false;
      return;
    }
    state.done = true;
    box.replaceChildren(BookWindow.confirmation(state, done.reserva));
    state.resolve(BookWindow.result(done));
  }

  // Las mismas reglas que el formulario propio de la página.
  static detailErrors(state, details) {
    const errors = {};
    const nombre = String(details.customerName || "").trim();
    if (!nombre) errors.customerName = "Dime tu nombre para la entrega.";
    else if (nombre.length > 80) errors.customerName = "El nombre es muy largo (máximo 80 caracteres).";
    const digitos = String(details.phone || "").replace(/\D/g, "");
    if (digitos.length < 10 || digitos.length > 15) errors.phone = "Dime un teléfono válido, de 10 a 15 dígitos.";
    const direccion = String(details.address || "").trim();
    if (!direccion) errors.address = "Dime la dirección exacta de entrega.";
    else if (direccion.length > 200) errors.address = "La dirección es muy larga (máximo 200 caracteres).";
    return errors;
  }

  static showErrors(state, errors) {
    let first = null;
    for (const name of Object.keys(state.messages)) {
      const text = errors[name] || "";
      state.messages[name].textContent = text;
      state.messages[name].hidden = !text;
      const input = state.form.elements[name];
      if (input) {
        input.setAttribute("aria-invalid", text ? "true" : "false");
        if (text && !first) first = input;
      }
    }
    first?.focus();
  }

  static confirmation(state, reserva) {
    const box = BookWindow.element("section", "", "confirmation");
    box.append(
      BookWindow.element("h2", "Listo"),
      BookWindow.element("p", `Tu folio es ${reserva.folio}.`),
      BookWindow.element("p", `Entrega a ${reserva.colonia}, ${reserva.bolsas} bolsas, ${reserva.tarifaTexto}, llega en ${reserva.tiempoTexto}.`),
      BookWindow.element("p", `Esta ventana se cierra ahora. El chat de ${state.caller} también muestra el folio.`),
    );
    return box;
  }

  static cancel(state, box) {
    if (state.done) return;
    state.done = true;
    const notice = BookWindow.element("section", "", "panel");
    notice.append(
      BookWindow.element("h2", "Cancelado"),
      BookWindow.element("p", `No se hizo nada. Esta ventana se cierra ahora, y el chat de ${state.caller} sigue.`),
    );
    box.replaceChildren(notice);
    state.resolve({
      ok: false,
      reason: "The visitor cancelled in this site's window. Nothing was done.",
    });
  }

  // Lo que vuelve al asistente que llama: solo el folio y lo hecho, nunca
  // los datos que el visitante escribió.
  static result(done) {
    return {
      ok: true,
      reference: done.reserva.folio,
      summary: done.resumen,
      note: "Done. The visitor checked it and typed their details in this site's window, which has now closed.",
    };
  }

  static hostOf(origin) {
    try {
      return new URL(origin).host;
    } catch {
      return "another site";
    }
  }

  static element(tag, text, className = "") {
    const element = document.createElement(tag);
    element.textContent = text;
    if (className) element.className = className;
    return element;
  }

  static message(name) {
    const line = BookWindow.element("p", "", "field-error");
    line.id = `write-${name}-error`;
    line.hidden = true;
    return line;
  }
}
