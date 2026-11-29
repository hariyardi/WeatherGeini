# WeatherGenie

> Check the sky's credit score before you step out.

A lightweight, dependency-free weather app. Search any city, see live conditions from
[WeatherAPI](https://www.weatherapi.com/), and get a plain-language "sky personality"
that tells you whether to step outside.

Built with HTML, CSS and vanilla JavaScript (ES modules) — no framework, no build step,
no mock data.

---

## Live app

- Production: **https://weathergenie-eta.vercel.app**
- Source: https://github.com/hariyardi/WeatherGeini
- Vercel project: `weathergenie` (`prj_mJ1xBQE767im7yQpoADtQZG4fUqH`)

## Features

- **Mumbai on launch** — the app fetches Mumbai's live current weather immediately.
- **City search** — submit button or Enter, empty input is validated locally.
- **Popular cities** — Mumbai, Delhi, Bengaluru, Hyderabad, Chennai, Kolkata, Pune,
  Ahmedabad, New York, London as clickable chips with a selected state.
- **Live conditions** — temperature (°C), feels-like, condition + API icon, humidity,
  wind (km/h), UV index, air quality (US EPA index + band), cloud cover, visibility,
  pressure, PM2.5 / PM10 / ozone, °F and last-updated time in the city's own timezone.
- **Air quality** — requested with `aqi=yes`; shows the EPA 1–6 band (Good → Hazardous),
  colour-coded with the band name always spelled out, plus pollutant concentrations.
  Cities whose station does not report AQI show "Not reported" instead of a fake value.
- **Sky personality** — a rule-based interpretation of temperature, condition and wind.
- **JSON viewer** — formatted and raw payloads, tab switching, copy to clipboard,
  scrollable panel, refreshed on every successful request.
- **Resilient states** — loading, validation, not-found, invalid key, rate limit,
  offline, server error and unexpected response, with retry where it makes sense.

## Project structure

```
public/
  index.html            Markup only (no inline styles or logic)
  favicon.svg
  css/styles.css        Design tokens, layout, components, responsive rules
  js/
    app.js              Orchestration, request race-guard, state transitions
    api.js              WeatherAPI client + typed error mapping
    personality.js      Interpretation rules and priority order
    theme.js            Visual accent derived from the condition
    ui.js               All DOM reads/writes and formatting
    json-viewer.js      Formatted/raw tabs + clipboard
    config.js           GENERATED from .env — do not edit by hand
scripts/build-config.js Reads .env and writes public/js/config.js
vercel.json             Static deploy config (output: public)
```

## Local development

Any static file server works, because the app uses ES modules:

```bash
# with Node installed
npx serve public

# or Python
python -m http.server 4173 --directory public
```

Then open `http://localhost:4173`.

### API key

The key lives in `.env` (git-ignored) and is compiled into `public/js/config.js`:

```bash
node scripts/build-config.js
```

`WEATHER_API_KEY` from the process environment takes priority over `.env`, so a CI
runner can inject it without writing a file. If no key is found, the existing
`config.js` is kept.

> **Security note (from the PRD):** this is a static frontend, so the WeatherAPI key is
> visible in the browser. It is a public client identifier, not a secret. Restrict or
> rotate it at weatherapi.com if it is abused.

## Interpretation rules (FR-05)

Rules are evaluated in priority order; the first match wins.

| # | Rule | Personality | Message |
|---|------|-------------|---------|
| 1 | Condition contains rain / drizzle / thunder / snow / sleet / shower / ice | **Rain Check** | Carry an umbrella before stepping out. |
| 2 | `wind_kph >= 30` | **Breezy Mode** | Expect strong winds. Dress accordingly. |
| 3 | `temp_c <= 10` | **Freeze Frame** | Bone-chilling cold. Bundle up tight. |
| 4 | `temp_c >= 35` | **Sun Alert** | Stay hydrated and avoid excessive sun exposure. |
| 5 | `18 <= temp_c <= 28` | **Perfect Day** | Great weather to step outside. |
| 6 | `10 < temp_c < 18` | **Cool & Crisp** | Chilly air. A light layer will keep you comfortable. |
| 7 | `28 < temp_c < 35` (fallback) | **Warm & Sticky** | Warm out there. Keep water handy and take it easy. |

## Error handling (FR-08)

| Situation | Detection | Message | Retry |
|-----------|-----------|---------|-------|
| Empty input | local validation | "Please enter a city name." | — |
| Unknown city | API code 1006 / HTTP 400 | "City not found. Check the spelling and try again." | no |
| Invalid / disabled key | API codes 1002, 2006, 2007, 2009 / HTTP 401, 403 | "API configuration error" | no |
| Rate limit | API code 2008 / HTTP 429 | "Temporarily unavailable — try again in a minute." | yes |
| No connection | `fetch` rejection | "No internet connection" | yes |
| Server down | HTTP 5xx | "Service unavailable" | yes |
| Unexpected payload | schema guard | "Something went wrong" | yes |

Stale responses cannot overwrite newer results: each request carries a sequence number
and the previous `AbortController` is aborted before a new request starts. A failed
request never blanks a card that already has valid data.

## Deploy

The site is a static bundle. `vercel.json` sets `outputDirectory: "public"`, so there is
no build step.

Production URL: https://weathergenie-eta.vercel.app

```bash
npx vercel deploy --prod --yes --token "$VERCEL_TOKEN"
```

### Automatic deploys on push

The repository is connected to the Vercel project, so every push to `main` triggers a
production deploy (and pull requests get preview URLs). Nothing else to configure.

If the connection is ever removed: Vercel → `weathergenie` → **Settings → Git →
Connect Git Repository** → `hariyardi/WeatherGeini`, branch `main`.

## Known limitations

- WeatherAPI resolves a bare `Delhi` to Delhi, Ontario (Canada). The app pins
  `Delhi` to `Delhi, India` in `QUERY_OVERRIDES` so the chip and free-text search agree.
- No geolocation, forecast, history or accounts — explicitly out of scope for the MVP.
