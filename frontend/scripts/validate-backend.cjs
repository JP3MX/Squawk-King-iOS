const net = require("node:net");

function validateBackendUrl(value) {
  const fail = () => {
    throw new Error("REACT_APP_BACKEND_URL must be a public HTTPS backend origin, without credentials, a path, query, or fragment.");
  };
  if (typeof value !== "string" || !value || value !== value.trim()) fail();
  let url;
  try { url = new URL(value); } catch { fail(); }
  const hostname = url.hostname.toLowerCase();
  if (url.protocol !== "https:" || url.username || url.password ||
      url.pathname !== "/" || url.search || url.hash ||
      !hostname.includes(".") || net.isIP(hostname) || hostname.startsWith("[") ||
      /(^|\.)(localhost|local|internal|invalid|test|example)$/.test(hostname) ||
      /(^|\.)example\.(com|net|org)$/.test(hostname)) fail();
  return url.origin;
}

if (require.main === module) {
  // Match Create React App's production .env precedence. Existing environment
  // values take priority, including an explicitly empty (invalid) value.
  const path = require("node:path");
  const dotenv = require("dotenv");
  const root = path.resolve(__dirname, "..");
  for (const name of [".env.production.local", ".env.local", ".env.production", ".env"]) {
    dotenv.config({ path: path.join(root, name) });
  }
  try {
    const origin = validateBackendUrl(process.env.REACT_APP_BACKEND_URL);
    console.log(`Validated production backend: ${origin}`);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

module.exports = { validateBackendUrl };
