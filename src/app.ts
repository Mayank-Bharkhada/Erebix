// APP FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// HTTP
import { createServer } from "http";

// EXPRESS
import express from "express";

// CORS
import cors from "cors";

// HELMET
import helmet from "helmet";

// MORGAN
import morgan from "morgan";

// CONFIG
import envConfigs from "@/configs/env.config";

// API
import apiRouter from "@/api";

// MIDDLEWARES
import errorMiddleware from "@/shared/middlewares/error.middleware";

// HANDLERS
import { ResponseHandler } from "@/shared/handlers/response.handler";

/*----------------------------------
- APP
----------------------------------*/

const app = express();
const httpServer = createServer(app);

app.use(helmet());

// CORS — restrict origins, methods and headers
app.use(
  cors({
    origin: envConfigs.app.cors.origin ?? "*",
    methods: ["GET", "POST", "PUT", "DELETE"],
    allowedHeaders: ["Content-Type", "Authorization"],
    credentials: true,
  }),
);

// Body parsing
app.use(express.json({ limit: "10mb" }));
app.use(express.urlencoded({ extended: true }));

// HTTP request logging
app.use(morgan("dev"));

// App-level health check
app.get("/health", (req, res) =>
  ResponseHandler.ok(res, "Service is healthy", {
    status: "healthy",
    uptime: process.uptime(),
  }),
);

// Mount API routes
app.use("/api", apiRouter);

// Global error handler — must be last
app.use(errorMiddleware);

export { app as default, httpServer };
