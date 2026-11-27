import axios from "axios";

const BACKEND_URL = (process.env.REACT_APP_BACKEND_URL || "").replace(/\/$/, "");
if (!/^https:\/\//i.test(BACKEND_URL)) {
  throw new Error(
    "REACT_APP_BACKEND_URL must be set to the production HTTPS backend before building the app.",
  );
}
export const API = `${BACKEND_URL}/api`;

// The backend authenticates with a JWT bearer token (localStorage.sk_token),
// attached by the request interceptor below — not a session cookie.
// Bearer-only: credentialed CORS requests are rejected when the backend allows
// origin "*", which blocked every call from the bundled iOS app (capacitor://localhost).
export const api = axios.create({ baseURL: API, withCredentials: false });

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("sk_token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export function getToken() {
  return localStorage.getItem("sk_token");
}

// Build the options for raw fetch() calls (streaming chat and protected file
// downloads). These requests bypass Axios, so they must attach the JWT here.
// This is a function so it reads the current token after login, rather than
// capturing an empty token when the module first loads.
export function authFetchInit(options = {}) {
  const token = localStorage.getItem("sk_token");
  const headers = new Headers(options.headers || {});
  if (token) headers.set("Authorization", `Bearer ${token}`);
  return { ...options, credentials: "omit", headers };
}

export function formatApiErrorDetail(detail) {
  if (detail == null) return "Something went wrong. Please try again.";
  if (typeof detail === "string") return detail;
  if (Array.isArray(detail))
    return detail
      .map((e) => (e && typeof e.msg === "string" ? e.msg : JSON.stringify(e)))
      .filter(Boolean)
      .join(" ");
  if (detail && typeof detail.msg === "string") return detail.msg;
  return String(detail);
}
