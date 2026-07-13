import "dotenv/config";
import express from "express";
import cookieParser from "cookie-parser";
import cors from "cors";
import helmet from "helmet";

import { waitForDb } from "./db.js";
import { connectRedis } from "./redisClient.js";
import { bootstrapAdmin } from "./utils/bootstrapAdmin.js";
import { attachSession, attachAdmin } from "./middleware/auth.js";
import { aiMode } from "./ai/aiEngine.js";
import { googleLoginEnabled, hostedDomain } from "./auth/google.js";

import authRoutes from "./routes/auth.js";
import submissionRoutes from "./routes/submissions.js";
import feedRoutes from "./routes/feed.js";
import recommendationRoutes from "./routes/recommendations.js";
import statsRoutes from "./routes/stats.js";
import adminRoutes from "./routes/admin.js";

const app = express();

app.use(helmet({ contentSecurityPolicy: false }));
app.use(cors({ origin: true, credentials: true }));
app.use(express.json({ limit: "100kb" }));
app.use(cookieParser(process.env.SESSION_SECRET || "change_me_in_prod"));
app.use(attachSession);
app.use(attachAdmin);

app.get("/health", (req, res) => {
  res.json({ status: "ok", ai_mode: aiMode(), google_login: googleLoginEnabled() });
});

app.use("/api/auth", authRoutes);
app.use("/api/submissions", submissionRoutes);
app.use("/api/feed", feedRoutes);
app.use("/api/recommendations", recommendationRoutes);
app.use("/api/stats", statsRoutes);
app.use("/api/admin", adminRoutes);

app.use((req, res) => {
  res.status(404).json({ error: "not_found" });
});

// eslint-disable-next-line no-unused-vars
app.use((err, req, res, next) => {
  console.error("[error]", err);
  res.status(500).json({ error: "internal_error", message: err.message });
});

const PORT = process.env.PORT || 4000;

async function start() {
  await waitForDb();
  await connectRedis();
  await bootstrapAdmin();
  app.listen(PORT, () => {
    console.log(
      `[deusto-voice] backend listening on :${PORT} ` +
      `(AI mode: ${aiMode()}, Google SSO: ${googleLoginEnabled() ? `enabled for ${hostedDomain()}` : "disabled"})`
    );
  });
}

start().catch((err) => {
  console.error("[fatal] failed to start server:", err);
  process.exit(1);
});
