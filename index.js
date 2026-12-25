import "dotenv/config";
import app from "./src/app.js";
import { closeDB } from "./src/config/db.js";
import { env } from "./src/config/env.js";

// Start local HTTP server only outside serverless environments (Vercel uses default export)
if (!env.isVercel && env.nodeEnv !== "production") {
  const server = app.listen(env.port, () => {
    console.log(`MentorLagbe API running on http://localhost:${env.port}`);
  });

  const shutdown = async (signal) => {
    console.log(`Received ${signal}, shutting down gracefully...`);
    server.close(async () => {
      try {
        await closeDB();
      } finally {
        process.exit(0);
      }
    });
  };

  process.on("SIGINT", () => shutdown("SIGINT"));
  process.on("SIGTERM", () => shutdown("SIGTERM"));
}

export default app;
