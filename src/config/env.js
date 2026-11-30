const isProduction = process.env.NODE_ENV === "production";
const isDevelopment = process.env.NODE_ENV === "development";

const DEV_FALLBACK_URL = "http://localhost:9090";
const PROD_FALLBACK_URL = "https://qr-menu-backend-mb9x.onrender.com";

const rawApiUrl =
  process.env.REACT_APP_API_URL ||
  (isProduction ? PROD_FALLBACK_URL : DEV_FALLBACK_URL);

const apiBaseUrl = rawApiUrl.trim().replace(/\/+$/, "");

export const ENV = Object.freeze({
  mode: process.env.NODE_ENV || "development",
  isDevelopment,
  isProduction,
  apiBaseUrl,
});