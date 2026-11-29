/**
 * DOM rendering layer.
 * Every value written here comes from the WeatherAPI payload — nothing is
 * hardcoded (FR-01, FR-04, FR-06). Exposes small state helpers so app.js can
 * stay focused on orchestration.
 */

const $ = (id) => document.getElementById(id);

const els = {
  form: $("search-form"),
  input: $("city-input"),
  searchButton: $("search-button"),
  searchButtonLabel: null,
  buttonSpinner: null,
  validation: $("search-validation"),
  chips: $("city-chips"),

  errorBanner: $("error-banner"),
  errorTitle: $("error-title"),
  errorMessage: $("error-message"),
  retryButton: $("retry-button"),

  weather: $("weather"),
  weatherCard: $("weather-card"),
  content: $("weather-content"),
  skeleton: $("weather-skeleton"),
  empty: $("hero-empty"),
  loading: $("loading-overlay"),
  loadingText: $("loading-text"),

  heroCity: $("hero-city"),
  heroRegion: $("hero-region"),
  heroLocaltime: $("hero-localtime"),
  heroTz: $("hero-tz"),
  heroTemp: $("hero-temp"),
  heroFeels: $("hero-feels"),
  heroIcon: $("hero-icon"),
  heroCondition: $("hero-condition"),

  personalityCard: $("personality-card"),
  personalityEmoji: $("personality-emoji"),
  personalityTitle: $("personality-title"),
  personalityDesc: $("personality-desc"),
  personalityBasis: $("personality-basis"),

  metricHumidity: $("metric-humidity"),
  metricHumiditySub: $("metric-humidity-sub"),
  metricWind: $("metric-wind"),
  metricWindSub: $("metric-wind-sub"),
  metricUv: $("metric-uv"),
  metricUvSub: $("metric-uv-sub"),
  metricAqiCard: $("metric-aqi-card"),
  metricAqi: $("metric-aqi"),
  metricAqiSub: $("metric-aqi-sub"),

  detailCloud: $("detail-cloud"),
  detailVisibility: $("detail-visibility"),
  detailPressure: $("detail-pressure"),
  detailPm25: $("detail-pm25"),
  detailPm10: $("detail-pm10"),
  detailO3: $("detail-o3"),
  detailWind: $("detail-wind"),
  detailTempF: $("detail-tempf"),
  detailTz: $("detail-tz"),
  detailsUpdated: $("details-updated"),
};

/* -------------------------------------------------------------------------- */
/* Formatting helpers                                                         */
/* -------------------------------------------------------------------------- */

function toNumber(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

/** 30 → "30", 30.4 → "30.4" (never invents precision the API didn't send). */
function formatNumber(value, fallback = "—") {
  const n = toNumber(value);
  if (n === null) return fallback;
  if (Number.isInteger(n)) return String(n);
  return n.toFixed(1);
}

function formatTime(epochSeconds, timeZone, options) {
  const epoch = toNumber(epochSeconds);
  if (epoch === null) return "—";
  try {
    return new Intl.DateTimeFormat("en-US", { ...options, timeZone }).format(new Date(epoch * 1000));
  } catch {
    return "—";
  }
}

function uvDescriptor(uv) {
  const value = toNumber(uv);
  if (value === null) return "UV exposure";
  if (value < 3) return "Low exposure";
  if (value < 6) return "Moderate exposure";
  if (value < 8) return "High exposure";
  if (value < 11) return "Very high exposure";
  return "Extreme exposure";
}

/** WeatherAPI ships the US EPA 1–6 band as `us-epa-index`. */
const AQI_LABELS = {
  1: "Good",
  2: "Moderate",
  3: "Unhealthy for sensitive groups",
  4: "Unhealthy",
  5: "Very unhealthy",
  6: "Hazardous",
};

function aqiLabel(index) {
  const value = toNumber(index);
  if (value === null) return "Not reported";
  return AQI_LABELS[Math.min(6, Math.max(1, Math.round(value)))] || "Not reported";
}

function withUnit(value, unit) {
  const n = toNumber(value);
  return n === null ? "—" : `${formatNumber(n)} ${unit}`;
}

function iconUrl(icon) {
  const value = String(icon || "");
  if (!value) return "";
  const absolute = value.startsWith("//")
    ? `https:${value}`
    : value.startsWith("http")
      ? value
      : `https://${value}`;
  // WeatherAPI ships 64px and 128px variants; prefer the sharper one.
  return absolute.replace("/64x64/", "/128x128/");
}

/* -------------------------------------------------------------------------- */
/* Initialisation                                                             */
/* -------------------------------------------------------------------------- */

/**
 * @param {{ onSubmit: Function, onChip: (city:string)=>void, onRetry: Function }} handlers
 */
export function init(handlers) {
  els.searchButtonLabel = els.searchButton.querySelector(".btn__label");
  els.buttonSpinner = els.searchButton.querySelector(".spinner");

  els.form.addEventListener("submit", (event) => {
    event.preventDefault();
    handlers.onSubmit();
  });

  els.retryButton.addEventListener("click", () => handlers.onRetry());

  els.input.addEventListener("input", () => {
    if (!els.validation.hidden) clearValidation();
  });

  els.chips.addEventListener("click", (event) => {
    const chip = event.target.closest(".chip");
    if (!chip) return;
    const city = chip.dataset.city;
    if (city) handlers.onChip({ city, query: chip.dataset.query || city });
  });
}

/**
 * @param {Array<string|{ label: string, query?: string }>} cities
 */
export function renderChips(cities) {
  const fragment = document.createDocumentFragment();
  for (const entry of cities) {
    const label = typeof entry === "string" ? entry : entry.label;
    const query = typeof entry === "string" ? entry : entry.query || entry.label;

    const li = document.createElement("li");
    const button = document.createElement("button");
    button.type = "button";
    button.className = "chip";
    button.dataset.city = label;
    button.dataset.query = query;
    button.setAttribute("aria-pressed", "false");
    button.textContent = label;
    li.appendChild(button);
    fragment.appendChild(li);
  }
  els.chips.replaceChildren(fragment);
}

/* -------------------------------------------------------------------------- */
/* Search input / validation                                                  */
/* -------------------------------------------------------------------------- */

export function getInputValue() {
  return els.input.value;
}

export function setInputValue(value) {
  els.input.value = value;
}

export function focusInput() {
  els.input.focus();
  els.input.select();
}

export function setValidation(message) {
  els.validation.textContent = message;
  els.validation.hidden = false;
  els.input.setAttribute("aria-invalid", "true");
}

export function clearValidation() {
  els.validation.textContent = "";
  els.validation.hidden = true;
  els.input.removeAttribute("aria-invalid");
}

/* -------------------------------------------------------------------------- */
/* Loading state                                                              */
/* -------------------------------------------------------------------------- */

export function setLoading(isLoading, cityLabel = "") {
  els.weather.setAttribute("aria-busy", String(isLoading));
  els.searchButton.disabled = isLoading;
  els.searchButton.classList.toggle("is-loading", isLoading);
  if (els.buttonSpinner) els.buttonSpinner.hidden = !isLoading;
  if (els.searchButtonLabel) els.searchButtonLabel.textContent = isLoading ? "Searching" : "Search";

  els.loading.hidden = !isLoading;
  if (isLoading) {
    els.loadingText.textContent = cityLabel
      ? `Fetching live weather for ${cityLabel}…`
      : "Fetching live weather…";
  }

  const hasData = !els.content.hidden;
  els.weatherCard.classList.toggle("is-refreshing", isLoading && hasData);

  if (isLoading && !hasData) {
    els.skeleton.hidden = false;
    els.empty.hidden = true;
  }
}

/* -------------------------------------------------------------------------- */
/* Error state                                                                */
/* -------------------------------------------------------------------------- */

export function showError({ title, message, retryable = true }) {
  els.errorTitle.textContent = title || "Something went wrong";
  els.errorMessage.textContent = message || "Please try again.";
  els.retryButton.hidden = !retryable;
  els.errorBanner.hidden = false;
}

export function clearError() {
  els.errorBanner.hidden = true;
  els.retryButton.hidden = true;
}

/** Shown only when there is no previously valid data to keep on screen. */
export function showEmptyState(message) {
  els.empty.querySelector(".hero__empty-text").textContent =
    message || "Search for a city to pull live conditions.";
  els.skeleton.hidden = true;
  els.empty.hidden = false;
  els.content.hidden = true;
}

/* -------------------------------------------------------------------------- */
/* Success state                                                              */
/* -------------------------------------------------------------------------- */

/**
 * @param {{ data: object, personality: object }} payload
 */
export function renderWeather({ data, personality }) {
  const { location, current } = data;
  const tz = location.tz_id || "UTC";

  // Location + city-local time
  els.heroCity.textContent = location.name;
  els.heroRegion.textContent = [location.region, location.country].filter(Boolean).join(", ") || "—";
  els.heroLocaltime.textContent = `${formatTime(location.localtime_epoch, tz, {
    weekday: "short",
    day: "numeric",
    month: "short",
  })} · ${formatTime(location.localtime_epoch, tz, {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })}`;
  els.heroTz.textContent = tz;

  // Temperature + condition
  els.heroTemp.textContent = formatNumber(current.temp_c);
  els.heroFeels.textContent = formatNumber(current.feelslike_c);
  els.heroCondition.textContent = current.condition.text;
  els.heroIcon.src = iconUrl(current.condition.icon);
  els.heroIcon.alt = `${current.condition.text} weather icon`;

  // Primary metrics
  els.metricHumidity.textContent = formatNumber(current.humidity);
  els.metricHumiditySub.textContent = "Relative humidity";
  els.metricWind.textContent = formatNumber(current.wind_kph);
  els.metricWindSub.textContent = current.wind_dir
    ? `Direction ${current.wind_dir}`
    : "Wind speed";
  els.metricUv.textContent = formatNumber(current.uv);
  els.metricUvSub.textContent = uvDescriptor(current.uv);

  // Air quality (optional block — some stations don't report it)
  const air = current.air_quality || {};
  const epaIndex = toNumber(air["us-epa-index"]);
  els.metricAqi.textContent = epaIndex === null ? "—" : formatNumber(epaIndex);
  if (epaIndex === null) {
    els.metricAqiCard.removeAttribute("data-aqi");
    els.metricAqiSub.textContent = "Not reported for this city";
  } else {
    els.metricAqiCard.dataset.aqi = String(Math.min(6, Math.max(1, Math.round(epaIndex))));
    els.metricAqiSub.textContent = `${aqiLabel(epaIndex)} · PM2.5 ${formatNumber(air.pm2_5)} µg/m³`;
  }

  // Secondary details
  els.detailCloud.textContent = `${formatNumber(current.cloud)}%`;
  els.detailVisibility.textContent = `${formatNumber(current.vis_km)} km`;
  els.detailPressure.textContent = `${formatNumber(current.pressure_mb)} mb`;
  els.detailPm25.textContent = withUnit(air.pm2_5, "µg/m³");
  els.detailPm10.textContent = withUnit(air.pm10, "µg/m³");
  els.detailO3.textContent = withUnit(air.o3, "µg/m³");
  els.detailWind.textContent = `${formatNumber(current.wind_kph)} km/h`;
  els.detailTempF.textContent = `${formatNumber(current.temp_f)} °F`;
  els.detailTz.textContent = tz;
  els.detailsUpdated.textContent = `${formatTime(current.last_updated_epoch, tz, {
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  })} local`;

  // Interpretation
  els.personalityCard.dataset.tone = personality.tone;
  els.personalityEmoji.textContent = personality.emoji;
  els.personalityTitle.textContent = personality.title;
  els.personalityDesc.textContent = personality.description;

  const basis = [
    `${formatNumber(current.temp_c)} °C`,
    `${formatNumber(current.wind_kph)} km/h wind`,
    current.condition.text,
  ];
  els.personalityBasis.replaceChildren(
    ...basis.map((text) => {
      const li = document.createElement("li");
      li.textContent = text;
      return li;
    })
  );
  els.personalityBasis.hidden = false;

  // Swap states
  els.skeleton.hidden = true;
  els.empty.hidden = true;
  els.content.hidden = false;
  els.weatherCard.classList.remove("is-refreshing");

  document.title = `${location.name}, ${location.country} · ${formatNumber(current.temp_c)}°C — WeatherGenie`;
}

export function setTheme(theme) {
  document.body.dataset.theme = theme;
}

export function setActiveChip(cityName) {
  const target = String(cityName || "").trim().toLowerCase();
  for (const chip of els.chips.querySelectorAll(".chip")) {
    const isActive = chip.dataset.city.trim().toLowerCase() === target;
    chip.setAttribute("aria-pressed", String(isActive));
  }
}
