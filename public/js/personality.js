/**
 * Weather interpretation (FR-05).
 *
 * Rules run in a fixed PRIORITY order and the first match wins, so
 * overlapping conditions resolve predictably:
 *
 *   1. Wet weather      rain / drizzle / thunder / snow / sleet / shower / ice
 *   2. Windy            wind_kph >= 30
 *   3. Very cold        temp_c <= 10
 *   4. Very hot         temp_c >= 35
 *   5. Pleasant         18 <= temp_c <= 28
 *   6. Cool             10 < temp_c < 18
 *   7. Warm             28 < temp_c < 35   (final fallback)
 *
 * Inputs used: temperature (°C), condition text and wind speed (km/h).
 */

export const PERSONALITY_RULES = [
  { id: "rain-check",   priority: 1, label: "Wet weather" },
  { id: "breezy-mode",  priority: 2, label: "Wind speed ≥ 30 km/h" },
  { id: "freeze-frame", priority: 3, label: "Temperature ≤ 10 °C" },
  { id: "sun-alert",    priority: 4, label: "Temperature ≥ 35 °C" },
  { id: "perfect-day",  priority: 5, label: "18 °C ≤ temperature ≤ 28 °C" },
  { id: "cool-crisp",   priority: 6, label: "10 °C < temperature < 18 °C" },
  { id: "warm-sticky",  priority: 7, label: "28 °C < temperature < 35 °C" },
];

const PERSONALITIES = {
  "rain-check": {
    title: "Rain Check",
    description: "Carry an umbrella before stepping out.",
    emoji: "🌧️",
    tone: "rain",
  },
  "breezy-mode": {
    title: "Breezy Mode",
    description: "Expect strong winds. Dress accordingly.",
    emoji: "💨",
    tone: "wind",
  },
  "freeze-frame": {
    title: "Freeze Frame",
    description: "Bone-chilling cold. Bundle up tight.",
    emoji: "🥶",
    tone: "cold",
  },
  "sun-alert": {
    title: "Sun Alert",
    description: "Stay hydrated and avoid excessive sun exposure.",
    emoji: "☀️",
    tone: "hot",
  },
  "perfect-day": {
    title: "Perfect Day",
    description: "Great weather to step outside.",
    emoji: "🌤️",
    tone: "good",
  },
  "cool-crisp": {
    title: "Cool & Crisp",
    description: "Chilly air. A light layer will keep you comfortable.",
    emoji: "🧥",
    tone: "cold",
  },
  "warm-sticky": {
    title: "Warm & Sticky",
    description: "Warm out there. Keep water handy and take it easy.",
    emoji: "😎",
    tone: "warm",
  },
};

const WET_CONDITION = /\b(rain|rainy|drizzle|shower|thunder|thunderstorm|storm|snow|sleet|blizzard|ice|icing|freezing)\b/i;

export function isWetCondition(conditionText) {
  return WET_CONDITION.test(String(conditionText || ""));
}

/**
 * @param {{ temp_c:number, wind_kph:number, condition?:{ text?:string } }} current
 * @returns {{ id:string, title:string, description:string, emoji:string, tone:string, priority:number }}
 */
export function getPersonality(current) {
  const temp = Number(current?.temp_c);
  const wind = Number(current?.wind_kph);
  const conditionText = current?.condition?.text || "";

  let id;
  if (isWetCondition(conditionText)) id = "rain-check";
  else if (Number.isFinite(wind) && wind >= 30) id = "breezy-mode";
  else if (Number.isFinite(temp) && temp <= 10) id = "freeze-frame";
  else if (Number.isFinite(temp) && temp >= 35) id = "sun-alert";
  else if (Number.isFinite(temp) && temp >= 18 && temp <= 28) id = "perfect-day";
  else if (Number.isFinite(temp) && temp < 18) id = "cool-crisp";
  else id = "warm-sticky";

  const preset = PERSONALITIES[id];
  const rule = PERSONALITY_RULES.find((item) => item.id === id);

  return {
    id,
    priority: rule ? rule.priority : 7,
    title: preset.title,
    description: preset.description,
    emoji: preset.emoji,
    tone: preset.tone,
  };
}
