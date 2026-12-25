import express from "express";
import cors from "cors";
import { env } from "./config/env.js";
import { connectDB } from "./config/db.js";
import { verifyToken } from "./middlewares/verifyToken.js";
import { verifyAdmin, verifyStudent, verifyTutor } from "./middlewares/verifyRole.js";
import { errorHandler, notFoundHandler } from "./middlewares/errorHandler.js";
import healthRouter from "./routes/health.js";
import usersRouter from "./routes/users.js";

const app = express();

// Strict CORS: allow only the configured CLIENT_URL (no trailing slash)
const corsOptions = {
  origin(origin, callback) {
    if (!origin || origin === env.clientUrl) {
      return callback(null, true);
    }
    return callback(new Error("CORS origin denied"));
  },
  allowedHeaders: ["Authorization", "Content-Type"],
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
};

app.use(cors(corsOptions));
app.use(express.json({ limit: "1mb" }));

// Lazy DB connection via cached singleton promise (safe for serverless cold starts)
app.use("/api", async (req, res, next) => {
  if (req.method === "OPTIONS") return next();
  try {
    await connectDB();
    return next();
  } catch (error) {
    console.error("[DB] Connection error:", error?.message || error);
    return res.status(503).json({ message: "Database temporarily unavailable" });
  }
});

// Public health routes
app.use(healthRouter);

// Authenticated user profile routes
app.use("/api/users", usersRouter);

// Role-verification smoke endpoints (used to test middleware chain cleanly)
app.get("/api/auth/verify", verifyToken, (req, res) => {
  res.json({ ok: true, user: req.user, token: req.authPayload });
});
app.get("/api/auth/verify-student", verifyToken, verifyStudent, (req, res) => {
  res.json({ ok: true, role: req.user.role });
});
app.get("/api/auth/verify-tutor", verifyToken, verifyTutor, (req, res) => {
  res.json({ ok: true, role: req.user.role });
});
app.get("/api/auth/verify-admin", verifyToken, verifyAdmin, (req, res) => {
  res.json({ ok: true, role: req.user.role });
});

// 404 & global error handlers
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
