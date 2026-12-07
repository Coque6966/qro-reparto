// Pruebas de QroReparto: cotización, reserva, privacidad y coherencia entre
// el .hocon y el manifiesto. No usan el runtime ni el repo oficial: solo el
// código propio del sitio.
//   node --test "tests/*.test.mjs"
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DeliveryStore } from "../js/delivery-store.js";
import { ZONAS, STRINGS_REPARTO } from "../js/delivery-data.js";
import { SiteActions, registerActions } from "../site-actions.js";
import { AssistantMount } from "../site.js";
import { App } from "../script.js";
import { BookWindow } from "../bridge/book-window.js";

// Domingo 6 dic 2026, 12:00: reparto abierto (8:00–20:00).
DeliveryStore.fixedNow = "2026-12-06T12:00:00";

function fakeRegistry() {
  const defs = [];
  return { defs, register(d) { defs.push(d); } };
}

const RESERVA = {
  colonia: "El Pueblito", bolsas: 2, referenciaPedido: "MQ-4821",
  customerName: "Ana", phone: "4421234567", address: "Calle de la Canasta 123",
};

test("zonas: 4 cubiertas + Santa Rosa Jáuregui sin cubrir", () => {
  assert.equal(ZONAS.length, 5);
  const cubiertas = ZONAS.filter((z) => z.cubierto);
  assert.equal(cubiertas.length, 4);
  const juriquilla = ZONAS.find((z) => z.id === "juriquilla");
  assert.equal(juriquilla.tarifa, 45);
  assert.equal(juriquilla.tiempoMin, 45);
  assert.equal(juriquilla.tiempoMax, 60);
  assert.equal(ZONAS.find((z) => z.id === "santa-rosa-jauregui").cubierto, false);
});

test("cotización Juriquilla 3 bolsas: $45, 45–60 minutos", () => {
  const store = new DeliveryStore();
  const q = store.quoteDelivery({ colonia: "Juriquilla", bolsas: 3 });
  assert.equal(q.ok, true);
  assert.equal(q.cubierto, true);
  assert.equal(q.tarifa, 45);
  assert.equal(q.tarifaTexto, "$45 MXN");
  assert.equal(q.tiempoTexto, "45–60 minutos");
});

test("cotización: hora estimada de llegada y comparación con recoger (T5)", () => {
  const store = new DeliveryStore();
  // Son las 12:00 (fixedNow): Juriquilla 45–60 min → llega entre 12:45 y 13:00.
  const q = store.quoteDelivery({ colonia: "Juriquilla", bolsas: 3 });
  assert.equal(q.llegaEntreTexto, "12:45–13:00");
  assert.deepEqual(q.llegaEntre, ["12:45", "13:00"]);
  assert.equal(q.comparacion.domicilio.costo, 45);
  assert.equal(q.comparacion.domicilio.llegaEntreTexto, "12:45–13:00");
  assert.equal(q.comparacion.recoger.costo, 0);
  assert.equal(q.comparacion.recoger.costoTexto, "$0 MXN");
  assert.match(q.comparacion.recoger.nota, /no tiene costo de reparto/);
  assert.equal(q.notaHorario, null);
  // Centro a las 12:00: 30–45 min → 12:30–12:45.
  assert.equal(store.quoteDelivery({ colonia: "Centro", bolsas: 1 }).llegaEntreTexto, "12:30–12:45");
});

test("cotización: colonia con errata se reconoce, la desconocida se niega (T5)", () => {
  const store = new DeliveryStore();
  // "Juriquila" (una letra cambiada) y "Corregidra" (una letra menos).
  assert.equal(store.quoteDelivery({ colonia: "Juriquila", bolsas: 2 }).colonia, "Juriquilla");
  assert.equal(store.quoteDelivery({ colonia: "Juriquila", bolsas: 2 }).tarifa, 45);
  assert.equal(store.quoteDelivery({ colonia: "Corregidra", bolsas: 2 }).colonia, "Corregidora");
  assert.equal(store.quoteDelivery({ colonia: "Corregidra", bolsas: 2 }).tarifa, 50);
  assert.equal(store.quoteDelivery({ colonia: "Polanco", bolsas: 2 }).ok, false);
  assert.equal(store.quoteDelivery({ colonia: "Juri", bolsas: 2 }).ok, false);
});

test("cotización: fuera de horario no promete hora de llegada (T5)", () => {
  DeliveryStore.fixedNow = "2026-12-06T21:00:00";
  const store = new DeliveryStore();
  const q = store.quoteDelivery({ colonia: "Juriquilla", bolsas: 3 });
  assert.equal(q.ok, true);
  assert.equal(q.tarifa, 45);
  assert.equal(q.llegaEntre, null);
  assert.equal(q.llegaEntreTexto, null);
  assert.match(q.notaHorario, /8:00–20:00/);
  DeliveryStore.fixedNow = "2026-12-06T12:00:00";
});

test("cotización: colonia desconocida se niega; Santa Rosa dice que no llega", () => {
  const store = new DeliveryStore();
  assert.equal(store.quoteDelivery({ colonia: "Polanco", bolsas: 2 }).ok, false);
  const sr = store.quoteDelivery({ colonia: "Santa Rosa Jáuregui", bolsas: 2 });
  assert.equal(sr.ok, true);
  assert.equal(sr.cubierto, false);
  assert.match(sr.motivo, /no llega/);
  // Sin acentos también la encuentra.
  assert.equal(store.quoteDelivery({ colonia: "santa rosa jauregui", bolsas: 1 }).cubierto, false);
  assert.equal(store.quoteDelivery({ colonia: "Juriquilla", bolsas: 0 }).ok, false);
  assert.equal(store.quoteDelivery({ colonia: "Juriquilla", bolsas: 11 }).ok, false);
});

test("reserva: folio QR-7730 y el resultado NO lleva datos personales", () => {
  const store = new DeliveryStore();
  const r = store.bookDelivery(RESERVA);
  assert.equal(r.ok, true);
  assert.equal(r.reserva.folio, "QR-7730");
  assert.equal(r.reserva.tarifa, 40);
  assert.equal(r.reserva.estado, "demo");
  // Lo que vuelve al chat del socio: solo folio + resumen, nunca nombre,
  // teléfono ni dirección. BookWindow.result es lo que recibe el agente.
  const paraChat = BookWindow.result(r);
  const texto = JSON.stringify(paraChat);
  assert.equal(texto.includes("4421234567"), false);
  assert.equal(texto.includes("Calle de la Canasta"), false);
  assert.equal(texto.includes("Ana"), false);
  assert.equal(paraChat.reference, "QR-7730");
  assert.ok(r.resumen.includes("QR-7730"));
  // El resumen trae la hora estimada de llegada (12:00 + 45–60 min).
  assert.ok(r.resumen.includes("12:45–13:00"), r.resumen);
  assert.equal(r.reserva.llegaEntreTexto, "12:45–13:00");
  // El resultado de bookDelivery tampoco lleva datos personales (I-4): ni
  // nombre, ni teléfono, ni dirección — solo folio y lo reservado.
  assert.equal("cliente" in r.reserva, false);
  const textoReserva = JSON.stringify(r.reserva);
  assert.equal(textoReserva.includes("Ana"), false);
  assert.equal(textoReserva.includes("4421234567"), false);
  assert.equal(textoReserva.includes("Calle de la Canasta"), false);
});

test("reserva: se niega sin nombre, con teléfono corto o sin dirección", () => {
  const store = new DeliveryStore();
  assert.equal(store.bookDelivery({ ...RESERVA, customerName: " " }).ok, false);
  assert.equal(store.bookDelivery({ ...RESERVA, phone: "123" }).ok, false);
  assert.equal(store.bookDelivery({ ...RESERVA, address: "" }).ok, false);
  assert.equal(store.bookDelivery({ ...RESERVA, colonia: "Santa Rosa Jáuregui" }).ok, false);
  assert.equal(store.bookingCount, 0);
});

test("reserva: fuera de horario se rechaza (21:00, cierra a las 20:00)", () => {
  DeliveryStore.fixedNow = "2026-12-06T21:00:00";
  const store = new DeliveryStore();
  const r = store.bookDelivery(RESERVA);
  assert.equal(r.ok, false);
  assert.match(r.reason, /20:00/);
  DeliveryStore.fixedNow = "2026-12-06T12:00:00";
});

test("acciones registradas: las 3 del diseño, con efecto correcto", () => {
  const reg = fakeRegistry();
  registerActions(reg);
  const porNombre = Object.fromEntries(reg.defs.map((d) => [d.name, d]));
  assert.deepEqual(Object.keys(porNombre).sort(), ["book_delivery", "get_delivery_state", "quote_delivery"]);
  assert.equal(porNombre.get_delivery_state.effect, "read");
  assert.equal(porNombre.quote_delivery.effect, "read");
  assert.equal(porNombre.book_delivery.effect, "irreversible");
  assert.equal(porNombre.get_delivery_state.execute().zonas.length, 5);
  assert.equal(SiteActions.quoteDeliveryAction().name, "quote_delivery");
});

test("puente: lecturas para todo el mundo, escritura solo a Mercado en Casa", () => {
  const def = BookWindow.definition();
  assert.equal(def.name, "book_delivery");
  assert.equal(def.effect, "irreversible");
  assert.equal(def.availability, "bridge");
  assert.deepEqual(def.callerOrigins, ["https://coque6966.github.io"]);
  assert.equal(def.confirmsInWindow, true);
  // La escritura del puente NO pide datos personales: solo colonia, bolsas
  // y referencia del pedido.
  assert.deepEqual(Object.keys(def.inputSchema.properties).sort(), ["bolsas", "colonia", "referenciaPedido"]);
  assert.equal("customerName" in def.inputSchema.properties, false);
  assert.equal("phone" in def.inputSchema.properties, false);
  assert.equal("address" in def.inputSchema.properties, false);
});

test("manifiesto y hocon: sample_queries idénticas, sin TODO ni huecos", () => {
  const manifest = JSON.parse(readFileSync(new URL("../agent-manifest.json", import.meta.url), "utf8"));
  const hocon = readFileSync(new URL("../qro_reparto.hocon", import.meta.url), "utf8");
  assert.equal(manifest.networks[0].name, "qro_reparto");
  assert.equal(manifest.networks[0].front_man, "reparto_assistant");
  assert.equal(manifest.llm_router.base_url, "https://openrouter.ai/api/v1");
  assert.deepEqual(manifest.allowed_peers, ["https://coque6966.github.io"]);
  assert.equal(manifest.peer_policy.mode, "closed");
  assert.equal(manifest.theme.primary, "#8A3B12");
  assert.deepEqual(manifest.actions.agentTools, ["get_delivery_state", "quote_delivery", "book_delivery"]);
  assert.ok(hocon.includes('"model_name": "google/gemma-4-31b-it:free"'));
  assert.ok(hocon.includes("https://coque6966.github.io/mercado-en-casa/mercado_en_casa"));
  const queries = [...hocon.matchAll(/"sample_queries": \[([\s\S]*?)\]/g)][0][1];
  const lista = [...queries.matchAll(/"([^"]+)"/g)].map((m) => m[1]);
  assert.deepEqual(lista, manifest.networks[0].sample_queries);
  assert.equal(hocon.includes("TODO"), false);
  assert.equal(hocon.includes("<"), false, "el hocon no debe tener huecos <...>");
  assert.equal(JSON.stringify(manifest).includes("TODO"), false);
});

test("diálogo de reserva: detalles reales y negativa con colonia sin cubrir", () => {
  const d = AssistantMount.reviewDetails("book_delivery", RESERVA);
  assert.equal(d.refusal, undefined);
  assert.equal(d.Colonia, "El Pueblito");
  assert.equal(d.Precio, "$40 MXN");
  assert.equal(d.Nombre, "Ana");
  const negado = AssistantMount.reviewDetails("book_delivery", { ...RESERVA, colonia: "Santa Rosa Jáuregui" });
  assert.ok(negado.refusal);
  assert.match(negado.refusal, /no llega/);
});

test("idioma: ES y EN tienen las mismas claves", () => {
  assert.deepEqual(Object.keys(STRINGS_REPARTO.es).sort(), Object.keys(STRINGS_REPARTO.en).sort());
});

test("idioma: getState devuelve el idioma activo (I-2)", () => {
  const store = new DeliveryStore();
  assert.equal(store.getState().idioma, "es");
  assert.equal(store.getState("en").idioma, "en");
  assert.equal(store.getState("en").zonas.length, 5);
  // La acción de lectura usa el idioma de la página (sin página, "es").
  assert.equal(SiteActions.readStateAction().execute().idioma, "es");
});

test("estado público: sin reservas, para compartir con otros sitios", () => {
  const pub = DeliveryStore.publicState();
  assert.equal("ultimaReserva" in pub, false);
  assert.equal(pub.zonas.length, 5);
  assert.ok(App.store instanceof DeliveryStore);
});
