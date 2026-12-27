import express from "express";
import cors from "cors";
import { env } from "./config/env.js";
import { errorHandler, notFoundHandler } from "./middlewares/errorHandler.js";
import healthRouter from "./routes/health.js";
import usersRouter from "./routes/users.js";
import tuitionsRouter from "./routes/tuitions.js";
import applicationsRouter from "./routes/applications.js";
import dashboardRouter from "./routes/dashboard.js";
import statsRouter from "./routes/stats.js";
import adminRouter from "./routes/admin.js";
import uploadsRouter from "./routes/uploads.js";
import paymentsRouter from "./routes/payments.js";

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

// Note: DB connects lazily through the singleton promise in src/config/db.js
// inside verifyToken (after JWT signature check) and inside route handlers.
// That way missing/invalid tokens return 401 immediately without touching MongoDB.

// Public health routes
app.use(healthRouter);

// Authenticated user profile routes
app.use("/api/users", usersRouter);

// Tuitions, applications, dashboard stats & public stats routes
app.use("/api/tuitions", tuitionsRouter);
app.use("/api/applications", applicationsRouter);
app.use("/api/dashboard", dashboardRouter);
app.use("/api/stats", statsRouter);
app.use("/api/admin", adminRouter);
app.use("/api/uploads", uploadsRouter);
app.use("/api/payments", paymentsRouter);

// 404 & global error handlers
app.use(notFoundHandler);
app.use(errorHandler);

export default app;
