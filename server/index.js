import "dotenv/config";
import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import { Low } from "lowdb";
import { JSONFile } from "lowdb/node";
import { nanoid } from "nanoid";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const exitOnError = (error, origin) => {
  console.error(`[SERVER] Unhandled ${origin}. Restarting...`, error);
  process.exit(1);
};

process.on("unhandledRejection", (reason) => exitOnError(reason, "promise rejection"));
process.on("uncaughtException", (error) => exitOnError(error, "exception"));

const PORT = process.env.PORT || 4000;
const JWT_SECRET = process.env.JWT_SECRET || "change-me-in-prod";
const TOKEN_TTL = process.env.TOKEN_TTL || "2h";
const TOKEN_ISSUER = process.env.TOKEN_ISSUER || "uas-pilot";
const TOKEN_AUDIENCE = process.env.TOKEN_AUDIENCE || "uas-pilot-client";
const FRONTEND_ORIGINS = (process.env.FRONTEND_ORIGINS || "http://localhost:5173,http://127.0.0.1:5173")
  .split(",")
  .map((origin) => origin.trim())
  .filter(Boolean);

if (JWT_SECRET === "change-me-in-prod") {
  if (process.env.NODE_ENV === "production") {
    throw new Error("JWT_SECRET must be set in production.");
  }
  console.warn("[SECURITY] JWT_SECRET is using the default value. Set JWT_SECRET in production.");
}

const dataDir = process.env.DATA_DIR || __dirname;
if (!fs.existsSync(dataDir)) {
  fs.mkdirSync(dataDir, { recursive: true });
}
const dbFile = path.join(dataDir, "data.json");
const adapter = new JSONFile(dbFile);
const initialData = {
  users: [],
  authLogs: [],
  locationLogs: [],
  clientErrors: [],
  jobCosts: [],
  maintenance: [],
  revokedTokens: [],
};
const db = new Low(adapter, initialData);

try {
  await db.read();
  if (!db.data) db.data = structuredClone(initialData);
  db.data.users ??= [];
  db.data.authLogs ??= [];
  db.data.locationLogs ??= [];
  db.data.clientErrors ??= [];
  db.data.jobCosts ??= [];
  db.data.maintenance ??= [];
  db.data.revokedTokens ??= [];
} catch (error) {
  console.error("[DB] Failed to read database, starting with defaults.", error);
  db.data = structuredClone(initialData);
}

if (db.data.users.length === 0) {
  const seed = async (username, password, name, role) => {
    const hash = await bcrypt.hash(password, 10);
    db.data.users.push({
      id: nanoid(),
      username,
      name,
      role,
      passwordHash: hash,
    });
  };
  await seed("pilot", "Pilot123!@#", "Alex Rivera", "pilot");
  await seed("admin", "Admin123!@#", "Jordan Blake", "admin");
  await seed("owner", "Owner123!@#", "Riley Chen", "owner");
  await db.write();
}

const app = express();
app.disable("x-powered-by");
app.use(
  helmet({
    referrerPolicy: { policy: "no-referrer" },
    frameguard: { action: "deny" },
    hsts: process.env.NODE_ENV === "production"
      ? { maxAge: 63072000, includeSubDomains: true, preload: true }
      : false,
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'", "'unsafe-inline'", "https://js.arcgis.com"],
        styleSrc: ["'self'", "'unsafe-inline'", "https://js.arcgis.com"],
        connectSrc: ["'self'", "https://*.arcgis.com", "https://services.arcgisonline.com"],
        imgSrc: ["'self'", "data:", "https:", "blob:"],
        fontSrc: ["'self'", "https://js.arcgis.com"],
        workerSrc: ["'self'", "blob:"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
      },
    },
  })
);
app.use(
  cors({
    origin: (origin, callback) => {
      // In production, require Origin header for security
      if (!origin && process.env.NODE_ENV === "production") {
        return callback(new Error("Origin header required"));
      }
      if (!origin) return callback(null, true);
      if (process.env.NODE_ENV !== "production") return callback(null, true);
      if (FRONTEND_ORIGINS.includes(origin)) return callback(null, true);
      return callback(new Error("Not allowed by CORS"));
    },
  })
);
app.use(express.json({ limit: "1mb" }));
app.use(
  rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 150,
    standardHeaders: true,
    legacyHeaders: false,
  })
);

const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many attempts. Try again later." },
});

const registerLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many registrations. Try again later." },
});

const hotspotsLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
});

const clientErrorLimiter = rateLimit({
  windowMs: 5 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
});

const resetLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many reset attempts. Try again later." },
});

const authenticatedLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 300,
  standardHeaders: true,
  legacyHeaders: false,
  message: { message: "Too many requests. Try again later." },
});

const logAuthEvent = (userId, username, action, req) => {
  db.data.authLogs.push({
    id: nanoid(),
    userId,
    username,
    action,
    ip: req.ip,
    userAgent: req.get("user-agent"),
    timestamp: new Date().toISOString(),
  });
};

const isRevoked = (jti) => {
  const token = db.data.revokedTokens.find((t) => t.jti === jti);
  if (!token) return false;
  if (Date.now() > token.exp) {
    db.data.revokedTokens = db.data.revokedTokens.filter((t) => t.jti !== jti);
    return false;
  }
  return true;
};

const revokeToken = async (jti, expSeconds) => {
  if (!jti || !expSeconds) return;
  // Clean up expired tokens before adding new one to prevent unbounded growth
  const now = Date.now();
  db.data.revokedTokens = db.data.revokedTokens.filter((token) => token.exp > now);
  db.data.revokedTokens.push({ jti, exp: expSeconds * 1000 });
  await db.write();
};

const validateString = (value, min, max) => typeof value === "string" && value.trim().length >= min && value.trim().length <= max;
const validatePassword = (value) => {
  if (typeof value !== "string" || value.length < 12) return false;
  const hasLower = /[a-z]/.test(value);
  const hasUpper = /[A-Z]/.test(value);
  const hasDigit = /\d/.test(value);
  const hasSpecial = /[!@#$%^&*(),.?":{}|<>]/.test(value);
  return hasLower && hasUpper && hasDigit && hasSpecial;
};
const validateNumber = (value, min = 0, max = Number.POSITIVE_INFINITY) =>
  typeof value === "number" && Number.isFinite(value) && value >= min && value <= max;
const parseNumberParam = (value, defaultValue, min, max) => {
  // If defaultValue is null, allow it to pass through for optional parameters
  if (defaultValue === null && (value === undefined || value === null || value === "")) {
    return null;
  }
  const num = Number(value);
  if (!Number.isFinite(num) || num < min || num > max) return defaultValue;
  return num;
};
const LOCATION_LOG_RETENTION_DAYS = Number(process.env.LOCATION_LOG_RETENTION_DAYS || 30);

const roundCoord = (value, digits = 3) => Number(value.toFixed(digits));
const toRadians = (value) => (value * Math.PI) / 180;
const distanceKm = (aLat, aLng, bLat, bLng) => {
  const dLat = toRadians(bLat - aLat);
  const dLng = toRadians(bLng - aLng);
  const lat1 = toRadians(aLat);
  const lat2 = toRadians(bLat);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h = sinLat * sinLat + Math.cos(lat1) * Math.cos(lat2) * sinLng * sinLng;
  return 6371 * 2 * Math.asin(Math.min(1, Math.sqrt(h)));
};

const parseExternalHotspots = (payload) => {
  if (!payload) return [];
  if (Array.isArray(payload)) return payload;
  if (payload.features && Array.isArray(payload.features)) {
    return payload.features
      .map((feature) => {
        const coords = feature?.geometry?.coordinates;
        if (!coords || coords.length < 2) return null;
        const [longitude, latitude] = coords;
        return {
          name: feature?.properties?.name ?? feature?.properties?.label ?? "Community Hotspot",
          latitude,
          longitude,
          count: feature?.properties?.count ?? 1,
        };
      })
      .filter(Boolean);
  }
  return [];
};

const HOTSPOTS_CACHE_TTL_MS = Number(process.env.HOTSPOTS_CACHE_TTL_MS || 300000);
let cachedHotspots = { fetchedAt: 0, data: [] };

const fetchExternalHotspots = async () => {
  const url = process.env.HOTSPOTS_FEED_URL;
  if (!url || typeof fetch !== "function") return [];
  const now = Date.now();
  if (HOTSPOTS_CACHE_TTL_MS > 0 && cachedHotspots.data.length && now - cachedHotspots.fetchedAt < HOTSPOTS_CACHE_TTL_MS) {
    return cachedHotspots.data;
  }
  try {
    const response = await fetch(url, { headers: { "User-Agent": "uas-pilot/1.0" } });
    if (!response.ok) return [];
    const payload = await response.json();
    const parsed = parseExternalHotspots(payload);
    cachedHotspots = { fetchedAt: now, data: parsed };
    return parsed;
  } catch {
    return [];
  }
};

const buildLocalHotspots = (logs) => {
  const buckets = new Map();
  logs.forEach((log) => {
    const lat = roundCoord(log.latitude);
    const lng = roundCoord(log.longitude);
    const key = `${lat},${lng}`;
    const current = buckets.get(key);
    if (!current) {
      buckets.set(key, { latitude: lat, longitude: lng, count: 1 });
      return;
    }
    current.count += 1;
  });
  return Array.from(buckets.values()).map((entry, index) => ({
    id: `local-${entry.latitude}-${entry.longitude}-${index}`,
    name: `Pilot Activity Area · ${entry.count} flights`,
    latitude: entry.latitude,
    longitude: entry.longitude,
    count: entry.count,
    type: "history",
  }));
};

const defaultMaintenanceItems = () => [
  {
    name: "Propellers inspection",
    intervalHours: 10,
    notes: "Check for nicks, delamination, and hub cracks.",
  },
  {
    name: "Propeller replacement",
    intervalHours: 100,
    notes: "Baseline replacement interval; adjust per manufacturer guidance.",
  },
  {
    name: "Motor check",
    intervalHours: 50,
    notes: "Spin test, listen for grinding, verify smooth rotation.",
  },
  {
    name: "Motor bearing noise/vibration check",
    intervalHours: 25,
    notes: "Inspect for play or vibration during hover/low RPM.",
  },
  {
    name: "Battery health review",
    intervalHours: 30,
    notes: "Check swelling, IR/health %, and balance.",
  },
  {
    name: "Battery cycle count review",
    intervalHours: 20,
    notes: "Verify cycle count and retire aging packs.",
  },
  {
    name: "Airframe inspection",
    intervalHours: 25,
    notes: "Check arms, fasteners, landing gear, and frame integrity.",
  },
  {
    name: "Firmware & geofence update",
    intervalHours: 20,
    notes: "Confirm firmware, controller, and geofence data are current.",
  },
  {
    name: "Compass/IMU calibration",
    intervalHours: 20,
    notes: "Calibrate if drift detected or after transport impacts.",
  },
  {
    name: "Gimbal calibration",
    intervalHours: 25,
    notes: "Verify horizon level and gimbal range of motion.",
  },
  {
    name: "Controller/antenna inspection",
    intervalHours: 40,
    notes: "Check antenna mounts, cables, and stick tension.",
  },
  {
    name: "Payload mount inspection",
    intervalHours: 40,
    notes: "Inspect payload latch/fasteners for wear.",
  },
  {
    name: "SD card/storage check",
    intervalHours: 30,
    notes: "Verify integrity, speed class, and free space.",
  },
];

const pruneLocationLogs = () => {
  if (!Number.isFinite(LOCATION_LOG_RETENTION_DAYS) || LOCATION_LOG_RETENTION_DAYS <= 0) return;
  const cutoff = Date.now() - LOCATION_LOG_RETENTION_DAYS * 24 * 60 * 60 * 1000;
  db.data.locationLogs = db.data.locationLogs.filter((log) => {
    const timestamp = Date.parse(log.timestamp);
    return Number.isNaN(timestamp) ? true : timestamp >= cutoff;
  });
};

const authMiddleware = (req, res, next) => {
  const header = req.get("authorization") || "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : null;
  if (!token) return res.status(401).json({ message: "Missing token" });
  try {
    const payload = jwt.verify(token, JWT_SECRET, {
      issuer: TOKEN_ISSUER,
      audience: TOKEN_AUDIENCE,
    });
    if (payload?.jti && isRevoked(payload.jti)) {
      return res.status(401).json({ message: "Token revoked" });
    }
    req.user = payload;
    return next();
  } catch {
    return res.status(401).json({ message: "Invalid token" });
  }
};

const requireRole = (roles) => (req, res, next) => {
  if (!roles.includes(req.user.role)) {
    return res.status(403).json({ message: "Forbidden" });
  }
  return next();
};

app.post("/api/auth/login", authLimiter, async (req, res) => {
  const { username, password } = req.body ?? {};
  if (!validateString(username, 3, 32) || !validateString(password, 8, 128)) {
    return res.status(400).json({ message: "Invalid credentials" });
  }

  const normalizedUsername = username.trim().toLowerCase();

  const user = db.data.users.find((u) => u.username === normalizedUsername);
  // Use a proper dummy hash if user doesn't exist to prevent timing attacks
  // This is bcrypt hash of 'dummy-password-for-timing-attack-prevention'
  // It ensures constant-time comparison whether user exists or not
  const hash = user?.passwordHash || "$2a$10$HH5/jXO.woHNq7I8EhqYp.eS16ePeSkviOUYNwxLCqv8jskGbeKFG";
  const ok = await bcrypt.compare(password, hash);
  
  if (!user || !ok) {
    logAuthEvent(user?.id ?? null, normalizedUsername, "login_failed", req);
    await db.write();
    return res.status(401).json({ message: "Invalid credentials" });
  }

  const token = jwt.sign(
    { id: user.id, username: user.username, role: user.role, name: user.name, jti: nanoid() },
    JWT_SECRET,
    { expiresIn: TOKEN_TTL, issuer: TOKEN_ISSUER, audience: TOKEN_AUDIENCE }
  );

  logAuthEvent(user.id, user.username, "login_success", req);
  await db.write();

  res.json({
    token,
    user: { id: user.id, username: user.username, name: user.name, role: user.role },
  });
});

app.post("/api/auth/register", registerLimiter, async (req, res) => {
  const { username, password, name } = req.body ?? {};
  if (!validateString(name, 2, 50) || !validateString(username, 3, 32) || !validatePassword(password)) {
    return res.status(400).json({ message: "Missing registration fields" });
  }
  const normalizedUsername = username.trim().toLowerCase();
  const displayName = name.trim();
  const exists = db.data.users.find((u) => u.username === normalizedUsername);
  if (exists) {
    return res.status(409).json({ message: "Username already exists" });
  }
  const hash = await bcrypt.hash(password, 10);
  const user = {
    id: nanoid(),
    username: normalizedUsername,
    name: displayName,
    role: "pilot",
    passwordHash: hash,
  };
  db.data.users.push(user);
  await db.write();

  logAuthEvent(user.id, user.username, "register", req);
  await db.write();

  const token = jwt.sign(
    { id: user.id, username: user.username, role: user.role, name: user.name, jti: nanoid() },
    JWT_SECRET,
    { expiresIn: TOKEN_TTL, issuer: TOKEN_ISSUER, audience: TOKEN_AUDIENCE }
  );

  res.json({
    token,
    user: { id: user.id, username: user.username, name: user.name, role: user.role },
  });
});

app.post("/api/auth/logout", authMiddleware, async (req, res) => {
  if (req.user?.jti && req.user?.exp) {
    await revokeToken(req.user.jti, req.user.exp);
  }
  logAuthEvent(req.user.id, req.user.username, "logout", req);
  await db.write();
  res.json({ ok: true });
});

app.post("/api/auth/reset", authMiddleware, async (req, res) => {
  const { currentPassword, newPassword, targetUsername } = req.body ?? {};
  if (!validatePassword(newPassword)) {
    return res.status(400).json({ message: "Password must be at least 8 characters and include letters + numbers." });
  }

  const normalizedTarget = typeof targetUsername === "string" ? targetUsername.trim().toLowerCase() : null;
  const isAdmin = req.user.role === "admin" || req.user.role === "owner";

  if (normalizedTarget && isAdmin) {
    const target = db.data.users.find((u) => u.username === normalizedTarget);
    if (!target) return res.status(404).json({ message: "User not found" });
    target.passwordHash = await bcrypt.hash(newPassword, 12);
    logAuthEvent(req.user.id, req.user.username, `password_reset:${target.username}`, req);
    await db.write();
    return res.json({ ok: true });
  }

  if (!validateString(currentPassword, 8, 128)) {
    return res.status(400).json({ message: "Current password required" });
  }

  const self = db.data.users.find((u) => u.id === req.user.id);
  if (!self) return res.status(404).json({ message: "User not found" });
  const ok = await bcrypt.compare(currentPassword, self.passwordHash);
  if (!ok) return res.status(401).json({ message: "Invalid current password" });
  self.passwordHash = await bcrypt.hash(newPassword, 12);
  logAuthEvent(req.user.id, req.user.username, "password_reset_self", req);
  await db.write();
  return res.json({ ok: true });
});

app.post("/api/auth/reset-public", resetLimiter, async (req, res) => {
  const { username, currentPassword, newPassword } = req.body ?? {};
  if (!validateString(username, 3, 32) || !validateString(currentPassword, 8, 128)) {
    return res.status(400).json({ message: "Missing reset fields" });
  }
  if (!validatePassword(newPassword)) {
    return res.status(400).json({ message: "Password must be at least 8 characters and include letters + numbers." });
  }
  const normalizedUsername = username.trim().toLowerCase();
  const user = db.data.users.find((u) => u.username === normalizedUsername);
  if (!user) return res.status(404).json({ message: "User not found" });
  const ok = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!ok) return res.status(401).json({ message: "Invalid current password" });
  user.passwordHash = await bcrypt.hash(newPassword, 12);
  logAuthEvent(user.id, user.username, "password_reset_self", req);
  await db.write();
  return res.json({ ok: true });
});

app.get("/api/auth/me", authMiddleware, (req, res) => {
  res.json({ user: req.user });
});

app.post("/api/locations", authMiddleware, authenticatedLimiter, async (req, res) => {
  const { latitude, longitude, accuracy } = req.body ?? {};
  if (typeof latitude !== "number" || typeof longitude !== "number") {
    return res.status(400).json({ message: "Invalid coordinates" });
  }
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) {
    return res.status(400).json({ message: "Coordinates out of range" });
  }
  pruneLocationLogs();
  db.data.locationLogs.push({
    id: nanoid(),
    userId: req.user.id,
    username: req.user.username,
    latitude,
    longitude,
    accuracy: accuracy ?? null,
    timestamp: new Date().toISOString(),
  });
  await db.write();
  res.json({ ok: true });
});

app.get("/api/logs/auth", authMiddleware, requireRole(["admin", "owner"]), (req, res) => {
  res.json({ logs: db.data.authLogs.slice(-500).reverse() });
});

app.get("/api/logs/locations", authMiddleware, requireRole(["admin", "owner"]), (req, res) => {
  res.json({ logs: db.data.locationLogs.slice(-1000).reverse() });
});

app.get("/api/hotspots", hotspotsLimiter, async (req, res) => {
  const lat = typeof req.query.lat === "string" ? parseNumberParam(req.query.lat, null, -90, 90) : null;
  const lng = typeof req.query.lng === "string" ? parseNumberParam(req.query.lng, null, -180, 180) : null;
  const radiusKm = typeof req.query.radiusKm === "string" ? parseNumberParam(req.query.radiusKm, 25, 1, 1000) : 25;
  const limit = typeof req.query.limit === "string" ? parseNumberParam(req.query.limit, 25, 1, 100) : 25;
  const source = typeof req.query.source === "string" ? req.query.source : "all";

  const external = source === "local" ? [] : await fetchExternalHotspots();
  const publicHotspots = external
    .filter((entry) => Number.isFinite(entry.latitude) && Number.isFinite(entry.longitude))
    .map((entry, index) => ({
      id: `public-${index}`,
      name: entry.name ?? "Community Hotspot",
      latitude: entry.latitude,
      longitude: entry.longitude,
      count: entry.count ?? 1,
      type: "community",
    }));

  let includeLocal = false;
  if (source !== "public" && req.get("authorization")) {
    try {
      const authHeader = req.get("authorization");
      const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7) : authHeader;
      jwt.verify(token, JWT_SECRET, { issuer: TOKEN_ISSUER, audience: TOKEN_AUDIENCE });
      includeLocal = true;
    } catch {
      includeLocal = false;
    }
  }
  const localLogs = includeLocal
    ? db.data.locationLogs.slice(-2000).filter((log) => typeof log.latitude === "number" && typeof log.longitude === "number")
    : [];
  const localHotspots = includeLocal ? buildLocalHotspots(localLogs) : [];

  const combined = [...publicHotspots, ...localHotspots].filter((site) => {
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return true;
    if (!Number.isFinite(radiusKm)) return true;
    return distanceKm(lat, lng, site.latitude, site.longitude) <= radiusKm;
  });

  const sorted = combined
    .sort((a, b) => (b.count ?? 0) - (a.count ?? 0))
    .slice(0, Number.isFinite(limit) ? limit : 25)
    .map(({ count, ...rest }) => rest);

  res.json({ hotspots: sorted });
});

app.get("/api/jobs", authMiddleware, authenticatedLimiter, (req, res) => {
  const jobs = db.data.jobCosts.filter((job) => job.userId === req.user.id);
  res.json({ jobs: jobs.slice(-500).reverse() });
});

app.post("/api/jobs", authMiddleware, authenticatedLimiter, async (req, res) => {
  const {
    client,
    jobName,
    date,
    hours = 0,
    rate = 0,
    travelCost = 0,
    miscCost = 0,
    discount = 0,
    taxRate = 0,
  } = req.body ?? {};
  if (!validateString(client, 2, 100) || !validateString(jobName, 2, 120) || !validateString(date, 8, 20)) {
    return res.status(400).json({ message: "Invalid job fields" });
  }
  if (![hours, rate, travelCost, miscCost, discount, taxRate].every((value) => validateNumber(value))) {
    return res.status(400).json({ message: "Invalid cost values" });
  }
  const job = {
    id: nanoid(),
    userId: req.user.id,
    client: client.trim(),
    jobName: jobName.trim(),
    date: date.trim(),
    hours,
    rate,
    travelCost,
    miscCost,
    discount,
    taxRate,
    createdAt: new Date().toISOString(),
  };
  db.data.jobCosts.push(job);
  await db.write();
  res.json({ job });
});

app.delete("/api/jobs/:id", authMiddleware, authenticatedLimiter, async (req, res) => {
  const { id } = req.params;
  const before = db.data.jobCosts.length;
  db.data.jobCosts = db.data.jobCosts.filter((job) => !(job.id === id && job.userId === req.user.id));
  if (db.data.jobCosts.length === before) {
    return res.status(404).json({ message: "Job not found" });
  }
  await db.write();
  res.json({ ok: true });
});

app.get("/api/maintenance", authMiddleware, authenticatedLimiter, async (req, res) => {
  const items = db.data.maintenance.filter((item) => item.userId === req.user.id);
  if (items.length) {
    return res.json({ items: items.slice(-500).reverse() });
  }
  const seeded = defaultMaintenanceItems().map((item) => ({
    id: nanoid(),
    userId: req.user.id,
    name: item.name,
    intervalHours: item.intervalHours,
    lastCompletedHours: 0,
    notes: item.notes ?? null,
    updatedAt: new Date().toISOString(),
  }));
  db.data.maintenance.push(...seeded);
  await db.write();
  res.json({ items: seeded });
});

app.post("/api/maintenance", authMiddleware, authenticatedLimiter, async (req, res) => {
  const { name, intervalHours, lastCompletedHours = 0, notes } = req.body ?? {};
  if (!validateString(name, 2, 120) || !validateNumber(intervalHours, 1, 10000)) {
    return res.status(400).json({ message: "Invalid maintenance fields" });
  }
  if (!validateNumber(lastCompletedHours, 0, 100000)) {
    return res.status(400).json({ message: "Invalid hours" });
  }
  const item = {
    id: nanoid(),
    userId: req.user.id,
    name: name.trim(),
    intervalHours,
    lastCompletedHours,
    notes: typeof notes === "string" && notes.trim() ? notes.trim() : null,
    updatedAt: new Date().toISOString(),
  };
  db.data.maintenance.push(item);
  await db.write();
  res.json({ item });
});

app.patch("/api/maintenance/:id", authMiddleware, authenticatedLimiter, async (req, res) => {
  const { id } = req.params;
  const item = db.data.maintenance.find((entry) => entry.id === id && entry.userId === req.user.id);
  if (!item) return res.status(404).json({ message: "Maintenance item not found" });
  const { name, intervalHours, lastCompletedHours, notes } = req.body ?? {};
  if (typeof name === "string" && validateString(name, 2, 120)) item.name = name.trim();
  if (validateNumber(intervalHours, 1, 10000)) item.intervalHours = intervalHours;
  if (validateNumber(lastCompletedHours, 0, 100000)) item.lastCompletedHours = lastCompletedHours;
  if (typeof notes === "string") item.notes = notes.trim() || null;
  item.updatedAt = new Date().toISOString();
  await db.write();
  res.json({ item });
});

app.delete("/api/maintenance/:id", authMiddleware, authenticatedLimiter, async (req, res) => {
  const { id } = req.params;
  const before = db.data.maintenance.length;
  db.data.maintenance = db.data.maintenance.filter((entry) => !(entry.id === id && entry.userId === req.user.id));
  if (db.data.maintenance.length === before) {
    return res.status(404).json({ message: "Maintenance item not found" });
  }
  await db.write();
  res.json({ ok: true });
});

app.post("/api/client-errors", clientErrorLimiter, async (req, res) => {
  const { message, stack, url, userAgent } = req.body ?? {};
  if (!validateString(message, 1, 1000)) {
    return res.status(400).json({ message: "Invalid error payload" });
  }
  db.data.clientErrors.push({
    id: nanoid(),
    message: message.trim(),
    stack: typeof stack === "string" ? stack.slice(0, 5000) : null,
    url: typeof url === "string" ? url.slice(0, 500) : null,
    userAgent: typeof userAgent === "string" ? userAgent.slice(0, 300) : null,
    timestamp: new Date().toISOString(),
  });
  if (db.data.clientErrors.length > 500) {
    db.data.clientErrors = db.data.clientErrors.slice(-500);
  }
  await db.write();
  res.json({ ok: true });
});

app.get("/api/health", (req, res) => {
  res.json({ status: "ok" });
});

const server = app.listen(PORT, () => {
  console.log(`Backend running on http://localhost:${PORT}`);
});

server.on("error", (error) => {
  console.error("[SERVER] Failed to start backend.", error);
  process.exit(1);
});

const shutdown = (signal) => {
  if (process.env.KEEP_ALIVE === "1") {
    console.warn(`[SERVER] Ignoring ${signal} (KEEP_ALIVE=1).`);
    return;
  }
  console.warn(`[SERVER] Received ${signal}. Shutting down...`);
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(1), 3000).unref();
};

process.on("SIGINT", () => shutdown("SIGINT"));
process.on("SIGTERM", () => shutdown("SIGTERM"));
