/**
 * WeatherGenie — application orchestration.
 *
 * Responsibilities:
 *  - boot with Mumbai (FR-01)
 *  - search by submit / Enter / chip (FR-02, FR-03)
 *  - keep only the newest response (FR-08: stale responses never win)
 *  - translate results into UI + interpretation (FR-04, FR-05, FR-06)
 *  - feed the JSON viewer (FR-07)
 */
import { fetchCurrentWeather, WeatherError } from "./api.js";
import { getPersonality } from "./personality.js";
import { getTheme } from "./theme.js";
import { initJsonViewer } from "./json-viewer.js";
import * as ui from "./ui.js";

const DEFAULT_CITY = "Mumbai";
const POPULAR_CITIES = [
  { label: "Mumbai" },
  // WeatherAPI resolves bare "Delhi" to Delhi, Ontario (Canada); pin the
  // intended city while keeping the chip label short.
  { label: "Delhi", query: "Delhi, India" },
  { label: "Bengaluru" },
  { label: "Hyderabad" },
  { label: "Chennai" },
  { label: "Kolkata" },
  { label: "Pune" },
  { label: "Ahmedabad" },
  { label: "New York" },
  { label: "London" },
];

/** Ambiguous bare city names → explicit API query. */
const QUERY_OVERRIDES = new Map([["delhi", "Delhi, India"]]);

const state = {
  requestId: 0,
  controller: null,
  lastQuery: DEFAULT_CITY,
  lastLabel: DEFAULT_CITY,
  hasData: false,
};

const viewer = initJsonViewer();

function normaliseCity(value) {
  return String(value ?? "").trim().replace(/\s+/g, " ");
}

function resolveQuery(city) {
  return QUERY_OVERRIDES.get(city.toLowerCase()) || city;
}

function boot() {
  ui.init({
    onSubmit: handleSubmit,
    onChip: handleChip,
    onRetry: handleRetry,
  });

  ui.renderChips(POPULAR_CITIES);
  ui.setInputValue(DEFAULT_CITY);
  ui.setActiveChip(DEFAULT_CITY);

  loadCity(DEFAULT_CITY);
}

function handleSubmit() {
  const city = normaliseCity(ui.getInputValue());

  if (!city) {
    ui.setValidation("Please enter a city name.");
    ui.focusInput();
    return;
  }

  ui.clearValidation();
  loadCity(resolveQuery(city), city);
}

/**
 * @param {{ city: string, query: string }} selection
 */
function handleChip({ city, query }) {
  const label = normaliseCity(city);
  if (!label) return;

  ui.setInputValue(label);
  ui.clearValidation();
  loadCity(query, label);
}

function handleRetry() {
  loadCity(state.lastQuery || DEFAULT_CITY, state.lastLabel || DEFAULT_CITY);
}

/**
 * Fetch and render one city. Only the most recent call may touch the DOM.
 * @param {string} query   City string sent to the API.
 * @param {string} [label] Friendly name shown while loading.
 */
async function loadCity(query, label = query) {
  const city = normaliseCity(query);
  if (!city) return;

  // Invalidate any in-flight request before starting a new one (FR-08).
  const requestId = ++state.requestId;
  state.controller?.abort();
  const controller = new AbortController();
  state.controller = controller;

  state.lastQuery = city;
  state.lastLabel = label;
  ui.clearError();
  ui.setLoading(true, label);

  try {
    const { data, raw } = await fetchCurrentWeather(city, { signal: controller.signal });
    if (requestId !== state.requestId) return;
    applySuccess(data, raw);
  } catch (error) {
    if (error?.name === "AbortError" || requestId !== state.requestId) return;
    applyFailure(error);
  } finally {
    if (requestId === state.requestId) {
      ui.setLoading(false);
      state.controller = null;
    }
  }
}

function applySuccess(data, raw) {
  const personality = getPersonality(data.current);

  state.hasData = true;

  ui.setTheme(getTheme(data.current));
  ui.renderWeather({ data, personality });
  ui.setActiveChip(data.location.name);
  ui.setInputValue(data.location.name);
  ui.clearValidation();
  viewer.setData(data, raw);
}

function applyFailure(error) {
  const isKnown = error instanceof WeatherError;

  ui.showError({
    title: isKnown ? error.title : "Something went wrong",
    message: isKnown
      ? error.message
      : "We couldn't load the weather. Please try again.",
    retryable: isKnown ? error.retryable !== false : true,
  });

  // Never blank the card: keep the last good reading if we have one (FR-08).
  if (!state.hasData) {
    ui.showEmptyState("Weather is unavailable right now. Use Retry or search another city.");
  }
}

boot();
