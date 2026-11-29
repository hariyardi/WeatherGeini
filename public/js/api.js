/**
 * WeatherAPI client (FR-10).
 * Single responsibility: build the request, call the API, normalise failures
 * into a typed WeatherError so the UI can show a specific message (FR-08).
 */
import { WEATHER_API_KEY, WEATHER_API_BASE } from "./config.js";

export class WeatherError extends Error {
  /**
   * @param {"config"|"not-found"|"rate-limit"|"network"|"service"|"unexpected"} kind
   * @param {string} message  User-facing message.
   * @param {{ title?: string, retryable?: boolean, code?: number|null, cause?: unknown }} [meta]
   */
  constructor(kind, message, meta = {}) {
    super(message);
    this.name = "WeatherError";
    this.kind = kind;
    this.title = meta.title || "Something went wrong";
    this.retryable = meta.retryable !== false;
    this.code = meta.code ?? null;
    if (meta.cause) this.cause = meta.cause;
  }
}

const ERROR_TITLES = {
  config: "API configuration error",
  "not-found": "City not found",
  "rate-limit": "Temporarily unavailable",
  network: "No internet connection",
  service: "Service unavailable",
  unexpected: "Something went wrong",
};

/** WeatherAPI documented error codes → app error kind. */
const API_ERROR_CODES = {
  1002: { kind: "config", message: "No API key was sent with the request." },
  1003: { kind: "unexpected", message: "The weather request was missing a city." },
  1006: { kind: "not-found", message: "City not found. Check the spelling and try again." },
  2006: { kind: "config", message: "The WeatherAPI key is invalid. Update the key and rebuild the app." },
  2007: { kind: "config", message: "The WeatherAPI key has been disabled." },
  2008: { kind: "rate-limit", message: "The weather service hit its rate limit. Please try again in a minute." },
  2009: { kind: "config", message: "The WeatherAPI key is not active." },
};

const NETWORK_MESSAGE = "Can't reach the weather service. Check your internet connection and try again.";
const SERVICE_MESSAGE = "The weather service is unavailable right now. Please try again shortly.";
const UNEXPECTED_MESSAGE = "We got an unexpected response from the weather service. Please try again.";

export function hasApiKey() {
  return typeof WEATHER_API_KEY === "string" && WEATHER_API_KEY.trim().length > 0;
}

/**
 * Fetch current weather for a city.
 * @param {string} city
 * @param {{ signal?: AbortSignal }} [options]
 * @returns {Promise<{ data: object, raw: string, requestedCity: string }>}
 */
export async function fetchCurrentWeather(city, { signal } = {}) {
  if (!hasApiKey()) {
    throw new WeatherError(
      "config",
      "No WeatherAPI key is configured. Add WEATHER_API_KEY to .env and run `node scripts/build-config.js`.",
      { title: ERROR_TITLES.config, retryable: false }
    );
  }

  const url = new URL(WEATHER_API_BASE);
  url.searchParams.set("key", WEATHER_API_KEY.trim());
  url.searchParams.set("q", city);
  url.searchParams.set("aqi", "yes");

  let response;
  try {
    response = await fetch(url, { signal, headers: { Accept: "application/json" } });
  } catch (cause) {
    if (cause && cause.name === "AbortError") throw cause;
    throw new WeatherError("network", NETWORK_MESSAGE, { title: ERROR_TITLES.network, cause });
  }

  let raw = "";
  try {
    raw = await response.text();
  } catch (cause) {
    if (cause && cause.name === "AbortError") throw cause;
    throw new WeatherError("network", NETWORK_MESSAGE, { title: ERROR_TITLES.network, cause });
  }

  let data = null;
  if (raw) {
    try {
      data = JSON.parse(raw);
    } catch {
      data = null;
    }
  }

  if (!response.ok) throw fromErrorResponse(response.status, data);

  if (!isValidPayload(data)) {
    throw new WeatherError("unexpected", UNEXPECTED_MESSAGE, { title: ERROR_TITLES.unexpected });
  }

  return { data, raw, requestedCity: city };
}

function fromErrorResponse(status, data) {
  const apiError = data && typeof data === "object" ? data.error : null;
  const code = apiError && Number.isFinite(Number(apiError.code)) ? Number(apiError.code) : null;
  const mapped = code !== null ? API_ERROR_CODES[code] : undefined;

  if (mapped) {
    return new WeatherError(mapped.kind, mapped.message, {
      title: ERROR_TITLES[mapped.kind],
      code,
      retryable: mapped.kind !== "config" && mapped.kind !== "not-found",
    });
  }

  if (status === 429) {
    return new WeatherError(
      "rate-limit",
      "Too many requests right now. Please wait a moment and try again.",
      { title: ERROR_TITLES["rate-limit"], code, retryable: true }
    );
  }

  if (status === 400 || status === 404) {
    return new WeatherError("not-found", "City not found. Check the spelling and try again.", {
      title: ERROR_TITLES["not-found"],
      code,
      retryable: false,
    });
  }

  if (status === 401 || status === 403) {
    return new WeatherError(
      "config",
      "The weather service rejected the API key. Check the key configuration.",
      { title: ERROR_TITLES.config, code, retryable: false }
    );
  }

  if (status >= 500) {
    return new WeatherError("service", SERVICE_MESSAGE, {
      title: ERROR_TITLES.service,
      code,
      retryable: true,
    });
  }

  return new WeatherError("unexpected", UNEXPECTED_MESSAGE, {
    title: ERROR_TITLES.unexpected,
    code,
    retryable: true,
  });
}

/** Guard against partial payloads replacing good data (FR-08). */
function isValidPayload(data) {
  if (!data || typeof data !== "object") return false;
  const { location, current } = data;
  if (!location || typeof location !== "object") return false;
  if (!current || typeof current !== "object") return false;
  if (typeof location.name !== "string" || !location.name) return false;
  if (typeof current.temp_c !== "number" || !Number.isFinite(current.temp_c)) return false;
  if (!current.condition || typeof current.condition.text !== "string") return false;
  return true;
}
