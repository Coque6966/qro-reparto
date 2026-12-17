# QroReparto — Reparto exprés en Querétaro

An open agentic website for a local courier (bike and motorbike) in Querétaro,
Mexico. Built for the [Cognizant Open Agentic Web Challenge](https://cognizant-agenticweb.devpost.com/)
(Devpost). Open source (MIT). Demo site: nothing booked here is real, nothing
is charged, and nothing is really delivered.

QroReparto is the partner site of [Mercado en Casa](https://coque6966.github.io/mercado-en-casa/)
(a neighborhood market): when a visitor there orders delivery, the market's
assistant asks this site to quote and book the delivery — two independent
agent websites talking to each other, in the visitor's browser, on the
visitor's own key. It also works on its own: quote a delivery by neighborhood
and book it here.

- Live site: https://coque6966.github.io/qro-reparto/
- Network URL: https://coque6966.github.io/qro-reparto/qro_reparto
- Partner site: [Mercado en Casa](https://coque6966.github.io/mercado-en-casa/) —
  network https://coque6966.github.io/mercado-en-casa/mercado_en_casa

## What it does

- Quotes delivery by neighborhood and order size: Centro $25 (30–45 min),
  Juriquilla $45 (45–60 min), El Pueblito $40 (45–60 min), Corregidora $50
  (60–75 min). Santa Rosa Jáuregui is not covered yet — the assistant says so
  plainly and offers pickup instead. A quote also gives the estimated arrival
  window from the time now (e.g. 12:45–13:00 for Juriquilla at noon) and the
  comparison with pickup at the market, which costs nothing for delivery.
  Misspelled neighborhoods are recognized when they are close enough
  ("Juriquila" → Juriquilla).
- Books a demo delivery (folio `QR-XXXX`). On this page the visitor types
  their details in the site's own form; when another site asks, the visitor
  types them in this site's own window — the calling chat only ever gets the
  folio and what was done, never the name, phone or address.
- An assistant (Spanish by default, partial ES | EN switch (static interface; dynamic messages still Spanish)) that answers zones,
  prices and times, and books the delivery.
- The page works without the assistant: the quote form and the manual booking
  form keep working if the runtime fails to load.

## How to try it (free with OpenRouter)

1. Open https://coque6966.github.io/qro-reparto/
2. Scroll to **Pregúntale a QroReparto**, open **⚙ AI model settings** and press
   **Connect with OpenRouter** (free model `google/gemma-4-31b-it:free`), or
   paste your own OpenRouter, Gemini, Groq or Otari key (Otari may require
   billing; it is not free). The key stays in your browser and is only sent to
   the provider you choose.
3. Try:
   - "¿Cuánto cuesta el reparto a Juriquilla para 3 bolsas?"
   - "¿Qué colonias cubren y cuánto tarda el reparto al Centro?"
   - "¿Reparten a Santa Rosa Jáuregui?"
   - "¿Cuánto cuesta enviar 5 bolsas a Corregidora?"
4. When you are done, choose **Delete setup** under Advanced settings and close
   the tab.

## Architecture

Built with the `agentify-website` skill from
[cognizant-ai-labs/agentic-web](https://github.com/cognizant-ai-labs/agentic-web)
(repo snapshot 6 Dec 2026, commit `e648b7ec`). The browser runtime is copied
unchanged from that skill; the network is generated from `qro_reparto.hocon`
with `build_network.mjs` — never edit `qro_reparto.network.json`,
`agent-mcp.json`, `.well-known/*` or `bridge/action-bridge.html` by hand.

- Network `qro_reparto`: a single front agent `reparto_assistant` with 3
  `website_*` tools, plus the Mercado en Casa partner network (reverse link:
  a visitor here can ask what the market sells). `max_steps: 12`.
- Actions (`site-actions.js`): `get_delivery_state` (read),
  `quote_delivery` (read), `book_delivery` (irreversible, browser
  confirmation dialog).
- Shared with other sites through `bridge/bridge-actions.js`:
  - Reads (`get_delivery_state`, `quote_delivery`) with `"*"`: any agent
    website in the world can ask what a delivery costs in Querétaro.
  - Write (`book_delivery`) only to the exact origin
    `https://coque6966.github.io`, via `bridge/book-window.js`: the visitor
    confirms in this site's own window. Never `"*"`.
- Default router: OpenRouter (`https://openrouter.ai/api/v1`), free model
  `google/gemma-4-31b-it:free`. Fallback (not yet tested live — needs your
  own key; Otari may require billing, it is not free): Otari
  `alibaba/qwen3.8-flash`.
- Hosting: GitHub Pages (free), HTTPS; Pages sends
  `Access-Control-Allow-Origin: *` on all responses, so partner calls work.
  (The `_headers` file is only used if the site is ever deployed to Netlify.)

## Linked site

- Partner network: https://coque6966.github.io/mercado-en-casa/mercado_en_casa
  (Mercado en Casa). The visitor agrees on a consent card before any contact.
- A request to the partner contains at most one or two short sentences, never
  names, emails, phone numbers or booking codes.

## Files

```text
index.html  styles.css  script.js        (page, App.page with getState/quote/book)
site.js     site-actions.js              (assistant boot, action registry)
js/delivery-data.js  js/delivery-store.js (zones, rates, quotes, bookings — no DOM)
qro_reparto.hocon                        (network source; the .json is generated)
qro_reparto.network.json                 (generated; do not edit by hand)
agent-manifest.json  links.json  agent-mcp.json  _headers
.well-known/  bridge/  runtime/  tests/
README.md  LICENSE (MIT)
```

## Run locally

```shell
node <agentic-web-repo>/skills/agentify-website/scripts/serve_site.mjs . --port 8081
# open http://127.0.0.1:8081/
```

Tests (own business logic, no runtime needed):

```shell
node --test "tests/*.test.mjs"
```

## Limits

- Static site only. No backend, no accounts: a demo booking lives in page
  memory and is gone on reload.
- `write` actions run without showing the visitor first (a known gap of the
  skill's runtime vs. the spec); this site has no `write` action, only reads
  and one irreversible booking.
- The network file, including instructions, is public.
