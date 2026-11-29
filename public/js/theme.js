/**
 * Presentation theme derived from the live condition.
 * Purely visual: it tints accents and glows, never changes data.
 */

const RULES = [
  { theme: "thunder", test: (text) => /thunder|storm/i.test(text) },
  { theme: "snow", test: (text) => /snow|sleet|blizzard|ice|freezing/i.test(text) },
  { theme: "rain", test: (text) => /rain|drizzle|shower/i.test(text) },
  { theme: "cloud", test: (text) => /cloud|overcast|mist|fog|haze|smoke|dust|sand/i.test(text) },
  { theme: "clear", test: () => true },
];

/**
 * @param {{ condition?: { text?: string }, is_day?: number }} current
 * @returns {"clear"|"cloud"|"rain"|"snow"|"thunder"|"night"}
 */
export function getTheme(current) {
  if (current && current.is_day === 0) return "night";
  const text = String(current?.condition?.text || "");
  return RULES.find((rule) => rule.test(text)).theme;
}
