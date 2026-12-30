import express from "express";
import cors from "cors";
import helmet from "helmet";
import rateLimit from "express-rate-limit";
import { corsOrigin } from "./config/cors";
import authRoutes from "./routes/auth";
import eventRoutes from "./routes/events";
import categoryRoutes from "./routes/categories";
import { HttpError } from "./utils/http";
import { ZodError } from "zod";
const app = express();
app.use(helmet());
app.use(
  cors({
    origin: corsOrigin,
    credentials: true,
  }),
);
app.use(express.json({ limit: "1mb" }));
app.get("/health", (_req, res) =>
  res.json({ status: "ok", service: "event-portal-api" }),
);
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: { message: "Too many login attempts. Try again in 15 minutes." },
});
app.use("/api/auth/login", loginLimiter);
app.use("/api/auth", authRoutes);
app.use("/api/events", eventRoutes);
app.use("/api/categories", categoryRoutes);
app.use((_req, _res, next) => next(new HttpError(404, "Route not found")));
app.use(
  (
    err: Error,
    _req: express.Request,
    res: express.Response,
    _next: express.NextFunction,
  ) => {
    if (err instanceof ZodError)
      return res
        .status(400)
        .json({
          message: "Validation failed",
          errors: err.issues.map((i) => ({
            field: i.path.join("."),
            message: i.message,
          })),
        });
    const status = err instanceof HttpError ? err.status : 500;
    if (status === 500) console.error(err);
    res
      .status(status)
      .json({
        message: status === 500 ? "Internal server error" : err.message,
      });
  },
);
export default app;
