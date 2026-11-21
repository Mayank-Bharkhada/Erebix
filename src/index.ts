// SERVER FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// APP
import app, { httpServer } from "@/app";

// UTILS
import { Logger } from "@/shared/utils/logger.util";
import envConfigs from "@/configs/env.config";

// DATABASE
import db from "@/configs/db.config";
import initSeed from "@/seeds/init.seed";

// Job Queue
import initQueue from "@/services/queue/init.queue";
import { getBullServerAdapter } from "@/shared/heplers/queue.helper";

// AI PROVIDERS — auto-registers LLM, Embeddings, VectorStore providers at import time
import "@/services/ai/modules/providers/llm/implementations/openrouter.llm";
import "@/services/ai/modules/providers/embeddings/implementations/ollama.embeddings";
import "@/services/ai/modules/providers/vectorstore/implementations/qdrant.vectorstore";

// BROWSER POOL
import BrowserPoolService from "@/services/browser/modules/pool/domain/service.pool";


/*----------------------------------
- VARIABLES
----------------------------------*/
const PORT = envConfigs.app.port ?? 3000;

/*----------------------------------
- GRACEFUL SHUTDOWN
----------------------------------*/
const gracefulShutdown = (signal: string): void => {
  Logger.info(`\n${signal} received, shutting down gracefully...`);

  // Disconnect from database
  db.disconnect();

  // Close HTTP server
  httpServer.close((err) => {
    if (err) {
      Logger.error("Error closing server:", {
        error: err.message,
        stack: err.stack,
        name: err.name,
      });
      process.exit(1);
    }
    Logger.info("Server closed successfully");
    process.exit(0);
  });

  // Force exit after 10 seconds
  setTimeout(() => {
    Logger.error("Shutdown timeout, forcing exit...");
    process.exit(1);
  }, 10000);
};

// Register shutdown handlers
process.on("SIGTERM", () => gracefulShutdown("SIGTERM"));
process.on("SIGINT", () => gracefulShutdown("SIGINT"));

// Handle uncaught errors
process.on("uncaughtException", (error) => {
  Logger.error("Uncaught Exception:", {
    error: error.message,
    stack: error.stack,
    name: error.name,
  });
  gracefulShutdown("UNCAUGHT_EXCEPTION");
});

process.on("unhandledRejection", (reason, promise) => {
  Logger.error("Unhandled Rejection at:", {
    reason: reason instanceof Error ? reason.message : String(reason),
    stack: reason instanceof Error ? reason.stack : undefined,
    promise: String(promise),
  });
  gracefulShutdown("UNHANDLED_REJECTION");
});

/*----------------------------------
- START SERVER
----------------------------------*/
async function startServer() {
  try {
    // Connect DB before starting server
    await db.connect();

    // Seed initial data
    await initSeed();

    // Init Job Queue
    const allQueues = await initQueue();

    // Browser pool service initialises on first use (lazy init via factory)
    Logger.info(`Browser engine configured: ${envConfigs.browser.engine}, pool size: ${envConfigs.browser.poolSize}`);

    // Add Bull MQ Adaptar
    const bullServerAdapter = getBullServerAdapter(allQueues);

    app.use(
      "/admin/bull",
      (req, res, next) => {
        res.set(
          "Cache-Control",
          "no-store, no-cache, must-revalidate, proxy-revalidate",
        );
        next();
      },
      bullServerAdapter.getRouter(),
    );

    httpServer.listen(PORT, () => {
      Logger.info(`🚀 Server running on http://localhost:${PORT}`);
      Logger.info(`Environment: ${envConfigs.app.nodeEnv ?? "development"}`);
    });
  } catch (err: any) {
    Logger.error("❌ Failed to start server:", {
      error: err.message,
      stack: err.stack,
      name: err.name,
    });
    process.exit(1);
  }
}

// Handle server errors
httpServer.on("error", (error: Error & { syscall?: string; code?: string }) => {
  if (error.syscall !== "listen") {
    throw error;
  }

  const bind = typeof PORT === "string" ? `Pipe ${PORT}` : `Port ${PORT}`;

  switch (error.code) {
    case "EACCES":
      Logger.error(`${bind} requires elevated privileges`);
      process.exit(1);
      break;
    case "EADDRINUSE":
      Logger.error(`${bind} is already in use`);
      process.exit(1);
      break;
    default:
      throw error;
  }
});

/*----------------------------------
- BOOTSTRAP
----------------------------------*/
startServer();

export { httpServer };
