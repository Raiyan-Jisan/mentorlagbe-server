import { Router } from "express";
import { getDb } from "../config/db.js";

const router = Router();

router.get("/", (req, res) => {
  res.json({
    service: "MentorLagbe API",
    status: "ok",
    timestamp: new Date().toISOString(),
  });
});

router.get("/api/health", async (req, res, next) => {
  try {
    const db = await getDb();
    await db.command({ ping: 1 });
    return res.json({
      status: "ok",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return next(error);
  }
});

export default router;
