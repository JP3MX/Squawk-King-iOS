import "dotenv/config";
import express, { Response, NextFunction } from "express";
import type { Request } from "express";
import session from "express-session";
import MemoryStore from "memorystore";
import passport from "passport";
import { Strategy as LocalStrategy } from "passport-local";
import { registerRoutes } from "./routes";
import { serveStatic } from "./static";
import { createServer } from "node:http";
import { storage } from "./storage";
import { stripPasswordHash } from "./auth-utils";
import type { User } from "@shared/schema";

const app = express();
const httpServer = createServer(app);

// ── Session store ────────────────────────────────────────────────────────────
// Trust Railway's reverse proxy so req.secure works correctly
app.set("trust proxy", 1);

const isProduction = process.env.NODE_ENV === "production";
const MStore = MemoryStore(session);
app.use(
  session({
    secret: process.env.SESSION_SECRET ?? "squawk-king-ia-dev-secret-change-in-prod",
    resave: false,
    saveUninitialized: false,
    cookie: {
      // "auto" defers to req.secure at request time (correctly detects HTTPS
      // via the trust-proxy setting above on Render/Railway) instead of a
      // hardcoded true, which silently drops Set-Cookie on any non-HTTPS
      // request (including local http://localhost testing).
      secure: "auto",
      httpOnly: true,
      maxAge: 7 * 24 * 60 * 60 * 1000, // 7 days
      sameSite: isProduction ? "none" : "lax",
    },
    store: new MStore({ checkPeriod: 86400000 }),
  })
);

// ── Passport ─────────────────────────────────────────────────────────────────
passport.use(
  new LocalStrategy({ usernameField: "email", passwordField: "password" }, (email, password, done) => {
    const raw = storage.getUserByEmail(email);
    if (raw?.accessStatus === "suspended" && raw?.role !== "admin")
      return done(null, false, { message: "Account suspended. Contact your administrator." });
    const user = storage.verifyPassword(email, password);
    if (!user) return done(null, false, { message: "Invalid email or password" });
    return done(null, stripPasswordHash(user));
  })
);

passport.serializeUser((user: any, done) => done(null, user.id));
passport.deserializeUser((id: number, done) => {
  const user = storage.getUser(id);
  done(null, stripPasswordHash(user) ?? false);
});

app.use(passport.initialize());
app.use(passport.session());

// Extend Express Request with passport user
declare global {
  namespace Express {
    interface User extends Omit<import("@shared/schema").User, "passwordHash"> {}
  }
}

// Stripe webhook needs the raw body buffer for signature verification.
app.use("/api/stripe/webhook", express.raw({ type: "application/json" }));

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

declare module "http" {
  interface IncomingMessage { rawBody: unknown; }
}

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric", minute: "2-digit", second: "2-digit", hour12: true,
  });
  console.log(`${formattedTime} [${source}] ${message}`);
}

app.use((req, res, next) => {
  const start = Date.now();
  const path = req.path;
  let capturedJsonResponse: Record<string, any> | undefined;
  const originalResJson = res.json;
  res.json = function (bodyJson, ...args) {
    capturedJsonResponse = bodyJson;
    return originalResJson.apply(res, [bodyJson, ...args]);
  };
  res.on("finish", () => {
    const duration = Date.now() - start;
    if (path.startsWith("/api")) {
      let logLine = `${req.method} ${path} ${res.statusCode} in ${duration}ms`;
      if (capturedJsonResponse) logLine += ` :: ${JSON.stringify(capturedJsonResponse)}`;
      log(logLine);
    }
  });
  next();
});

(async () => {
  await registerRoutes(httpServer, app);

  app.use((err: any, _req: Request, res: Response, next: NextFunction) => {
    const status = err.status || err.statusCode || 500;
    const message = err.message || "Internal Server Error";
    console.error("Internal Server Error:", err);
    if (res.headersSent) return next(err);
    return res.status(status).json({ message });
  });

  if (process.env.NODE_ENV === "production") {
    serveStatic(app);
  } else {
    const { setupVite } = await import("./vite");
    await setupVite(httpServer, app);
  }

  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen({ port, host: "0.0.0.0", reusePort: true }, () => {
    log(`Squawk King IA v1.0.6 (jp3-palmas-corpus-authority) serving on port ${port}`);
  });
})();
