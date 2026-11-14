// VITEST GLOBAL SETUP

import { vi } from "vitest";

// Load test env vars before any module resolves envConfig
// Tests use a dedicated .env.test so the real env is not required
process.env.PORT = "3001";
process.env.NODE_ENV = "test";
process.env.CORS_ORIGIN = "http://localhost:3001";
process.env.SERVICE_NAME = "ai";
process.env.SERVER_TYPE = "api";
process.env.JWT_SECRET_KEY = "test-jwt-secret";
process.env.AUTH_DATABASE_URL = "mongodb://127.0.0.1:27017/phantom-test";
process.env.QUEUE_DATABASE_URL = "mongodb://127.0.0.1:27017/phantom-queue-test";
process.env.AWS_REGION = "us-east-1";
process.env.DEFAULT_ADMIN_EMAIL = "admin@test.com";
process.env.DEFAULT_ADMIN_PASSWORD = "testpassword123";
process.env.REDIS_LOCAL_HOST = "127.0.0.1";
process.env.REDIS_LOCAL_PORT = "6379";
process.env.REDIS_LOCAL_DB = "9";
process.env.REDIS_QUEUE_HOST = "127.0.0.1";
process.env.REDIS_QUEUE_PORT = "6379";
process.env.REDIS_QUEUE_DB = "10";
process.env.REDIS_CLOUD_HOST = "127.0.0.1";
process.env.REDIS_CLOUD_PORT = "6379";
process.env.REDIS_CLOUD_DB = "11";
process.env.BROWSER_ENGINE = "chromium";
process.env.BROWSER_POOL_SIZE = "2";
process.env.DEFAULT_VECTOR_STORE_PROVIDER = "qdrant";
process.env.DEFAULT_VECTOR_STORE_URL = "https://8b9a0f7a-7265-45b8-9c73-6925398978a5.sa-east-1-0.aws.cloud.qdrant.io";
process.env.DEFAULT_VECTOR_STORE_COLLECTION = "agent_knowledge_test";
process.env.DEFAULT_VECTOR_STORE_API_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJhY2Nlc3MiOiJtIiwic3ViamVjdCI6ImFwaS1rZXk6NTlhNTg2MGMtODBjYi00OGMyLWI1N2ItNTgwMjE2MDllNjgwIn0.z2SecCZQ4xwlCFvNSCFR3r8D9B7osW5NhtkB1qDxKb0";
process.env.CREDENTIAL_ENCRYPTION_KEY =
  "abcdef0123456789abcdef0123456789abcdef0123456789abcdef0123456789";
process.env.DEFAULT_LLM_PROVIDER = "openrouter";
process.env.DEFAULT_LLM_API_KEY = process.env.DEFAULT_LLM_API_KEY ?? "test-key";
process.env.DEFAULT_LLM_MODEL = "openai/gpt-4o-mini";
process.env.DEFAULT_EMBEDDINGS_PROVIDER = "ollama";
process.env.DEFAULT_EMBEDDINGS_MODEL = "nomic-embed-text";
process.env.DEFAULT_EMBEDDINGS_URL = "http://3.12.222.166";
process.env.DEFAULT_EMBEDDINGS_API_KEY = "7f9d8a5b1c4e2f6a9d3b8c7e1f4a6d2c8b9e5f1a7d3c6e8b4a2f9c1d7e5b3a6";
process.env.AGENT_MAX_RETRIES = "3";
process.env.AGENT_MAX_REPLANS = "2";
