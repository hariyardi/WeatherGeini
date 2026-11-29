#!/usr/bin/env node
/**
 * Generates public/js/config.js from WEATHER_API_KEY.
 * Priority: process.env.WEATHER_API_KEY → .env → keep existing config.js.
 *
 * Usage: node scripts/build-config.js
 */
const fs = require("fs");
const path = require("path");

const root = path.resolve(__dirname, "..");
const envPath = path.join(root, ".env");
const outPath = path.join(root, "public", "js", "config.js");
const apiBase = "https://api.weatherapi.com/v1/current.json";

function readEnvFile(file) {
  if (!fs.existsSync(file)) return {};
  const result = {};
  for (const line of fs.readFileSync(file, "utf8").split(/\r?\n/)) {
    const match = line.match(/^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/);
    if (!match) continue;
    result[match[1]] = match[2].replace(/^['"]|['"]$/g, "").trim();
  }
  return result;
}

const fileEnv = readEnvFile(envPath);
const key = (process.env.WEATHER_API_KEY || fileEnv.WEATHER_API_KEY || "").trim();

if (!key) {
  if (fs.existsSync(outPath)) {
    console.warn("[build-config] No key found; keeping the existing public/js/config.js.");
  } else {
    console.error("[build-config] No WEATHER_API_KEY in the environment or .env file.");
    process.exitCode = 1;
  }
} else {
  const contents = `/**
 * AUTO-GENERATED FILE — do not edit by hand.
 * Source of truth: .env (WEATHER_API_KEY) → \`node scripts/build-config.js\`.
 *
 * A static frontend cannot keep this key secret (see PRD non-functional
 * requirements); treat it as a public identifier and restrict it at
 * weatherapi.com if needed.
 */
export const WEATHER_API_KEY = ${JSON.stringify(key)};
export const WEATHER_API_BASE = ${JSON.stringify(apiBase)};
`;
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, contents, "utf8");
  console.log(`[build-config] Wrote ${path.relative(root, outPath)}.`);
}
