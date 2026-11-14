// VITEST GLOBAL SETUP

// Load .env — all real config (API keys, URLs, models) comes from here
import dotenv from "dotenv";
dotenv.config();

// Override only test-specific values so we don't touch real data
process.env.NODE_ENV = "test";
process.env.PORT = "3001";
process.env.AUTH_DATABASE_URL = "mongodb://127.0.0.1:27017/phantom-test";
process.env.QUEUE_DATABASE_URL = "mongodb://127.0.0.1:27017/phantom-queue-test";
process.env.REDIS_LOCAL_DB = "9";
process.env.REDIS_QUEUE_DB = "10";
process.env.REDIS_CLOUD_DB = "11";
process.env.DEFAULT_VECTOR_STORE_COLLECTION = "agent_knowledge_test";
