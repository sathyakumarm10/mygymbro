import dotenv from "dotenv";
import express from "express";
import helmet from "helmet";
import cors from "cors";
import cookieParser from "cookie-parser";
import rateLimit from "express-rate-limit";
import { prisma } from "./lib/prisma.js";
import authRouter from "./routes/auth.js";
import exercisesRouter from "./routes/exercises.js";
import profileRouter from "./routes/profile.js";
import workoutsRouter from "./routes/workouts.js";
import nutritionRouter from "./routes/nutrition.js";

dotenv.config();

const app = express();

app.use(helmet());

// Authentication uses HTTP-only cookies, so CORS must allow credentials and
// only trust the explicit frontend origin configured by the environment.
const webOrigin = process.env.WEB_ORIGIN ?? "http://localhost:5173";
app.use(
  cors({
    origin: webOrigin,
    credentials: true,
  })
);

app.use(express.json({ limit: "50kb" }));
app.use(cookieParser());

// Basic rate limiting for all API requests.
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  limit: 500,
  standardHeaders: true,
  legacyHeaders: false,
});

app.use("/api", apiLimiter);

const port = Number(process.env.PORT) || 5000;

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "mygymbro-api" });
});

app.use("/api/auth", authRouter);
app.use("/api", exercisesRouter);
app.use("/api/profile", profileRouter);
app.use("/api", workoutsRouter);
app.use("/api/nutrition", nutritionRouter);

const startServer = async () => {
  try {
    await prisma.$connect();
    console.log("Connected to PostgreSQL via Prisma");

    app.listen(port, () => {
      console.log(`MyGymBro API running on port ${port}`);
    });
  } catch (error) {
    console.error("Failed to connect to PostgreSQL:", error);
    process.exit(1);
  }
};

startServer();