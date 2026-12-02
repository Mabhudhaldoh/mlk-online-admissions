import "dotenv/config";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import rateLimit from "express-rate-limit";
import { connectDB } from "./config/db.js";
import authRoutes from "./routes/auth.js";
import applicationRoutes from "./routes/applications.js";

const app = express();
app.set("trust proxy", 1);
app.use(helmet({ crossOriginResourcePolicy: { policy: "cross-origin" } }));
app.use(cors({ origin: process.env.CLIENT_ORIGIN?.split(",") || true }));
app.use(express.json({ limit: "1mb" }));
app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 300, standardHeaders: true, legacyHeaders: false }));

app.get("/api/health", async (req, res) => {
  try {
    await connectDB();
    res.json({ ok: true, service: "MLK Online Admissions", database: "connected" });
  } catch {
    res.status(503).json({ ok: false, service: "MLK Online Admissions", database: "unavailable" });
  }
});

app.use("/api/auth", async (req, res, next) => { try { await connectDB(); next(); } catch (e) { next(e); } }, authRoutes);
app.use("/api/applications", async (req, res, next) => { try { await connectDB(); next(); } catch (e) { next(e); } }, applicationRoutes);

app.use((err, req, res, next) => {
  console.error(err);
  if (err.name === "MulterError") return res.status(400).json({ message: err.code === "LIMIT_FILE_SIZE" ? "Each file must be 5 MB or smaller." : "There was a problem with the uploaded files." });
  res.status(err.status || 500).json({ message: err.message || "An unexpected server error occurred." });
});

export default app;
