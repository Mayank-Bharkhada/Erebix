// ENV CONFIG FILE

/*----------------------------------
 - IMPORTS
----------------------------------*/

// DOTENV
import dotenv from "dotenv";

// ZOD
import { z } from "zod";

/*----------------------------------
- CONFIGS
----------------------------------*/
dotenv.config();

// SCHEMA
const envSchema = z.object({
  // App configuration
  PORT: z.coerce.number().min(1),
  NODE_ENV: z.string().nonempty(),
  CORS_ORIGIN: z.string().nonempty(),
  SERVICE_NAME: z.enum(["auth", "queue", "ai", "browser", "credentials"]),
  SERVER_TYPE: z.enum(["api", "crons", "webhooks"]),

  // Auth
  JWT_SECRET_KEY: z.string().nonempty(),

  // DB
  AUTH_DATABASE_URL: z.string().nonempty(),
  QUEUE_DATABASE_URL: z.string().nonempty(),

  // AWS
  AWS_REGION: z.string().nonempty(),

  // DEFAULT
  DEFAULT_ADMIN_EMAIL: z.string().nonempty(),
  DEFAULT_ADMIN_PASSWORD: z.string().nonempty(),
  DEFAULT_ORG_SLUG: z.string().nonempty().default("default"),
  DEFAULT_ORG_NAME: z.string().nonempty().default("Default Organization"),

  // REDIS - LOCAL (ephemeral, single-server data)
  REDIS_LOCAL_HOST: z.string().default("127.0.0.1"),
  REDIS_LOCAL_PORT: z.coerce.number().default(6379),
  REDIS_LOCAL_PASSWORD: z.string().optional(),
  REDIS_LOCAL_DB: z.coerce.number().default(0),

  // REDIS - QUEUE (BullMQ job queues)
  REDIS_QUEUE_HOST: z.string().nonempty(),
  REDIS_QUEUE_PORT: z.coerce.number().default(6379),
  REDIS_QUEUE_PASSWORD: z.string().optional(),
  REDIS_QUEUE_DB: z.coerce.number().default(0),

  // REDIS - CLOUD (shared across all server instances)
  REDIS_CLOUD_HOST: z.string().nonempty(),
  REDIS_CLOUD_PORT: z.coerce.number().default(6379),
  REDIS_CLOUD_PASSWORD: z.string().optional(),
  REDIS_CLOUD_DB: z.coerce.number().default(0),

  // BROWSER
  BROWSER_ENGINE: z.enum(["firefox", "chromium"]).default("chromium"),
  BROWSER_POOL_SIZE: z.coerce.number().min(1).default(5),

  // VECTOR STORE (provider-agnostic — consumed by any IVectorStoreProvider implementation)
  DEFAULT_VECTOR_STORE_PROVIDER: z.string().nonempty().default("qdrant"),
  DEFAULT_VECTOR_STORE_URL: z.string().nonempty(),
  DEFAULT_VECTOR_STORE_COLLECTION: z.string().nonempty(),
  DEFAULT_VECTOR_STORE_API_KEY: z.string().optional(),

  // CREDENTIALS VAULT
  // Must be a non-empty hex string of at least 64 chars (32 bytes for AES-256)
  CREDENTIAL_ENCRYPTION_KEY: z
    .string()
    .regex(/^[0-9a-fA-F]{64,}$/, "CREDENTIAL_ENCRYPTION_KEY must be a hex string of at least 64 characters (32 bytes)"),

  // LLM PROVIDER
  DEFAULT_LLM_PROVIDER: z.string().nonempty().default("openrouter"),
  DEFAULT_LLM_API_KEY: z.string().optional(),
  DEFAULT_LLM_MODEL: z.string().nonempty().default("openai/gpt-4o"),
  DEFAULT_LLM_URL: z.string().optional(),

  // EMBEDDINGS PROVIDER
  DEFAULT_EMBEDDINGS_PROVIDER: z.string().nonempty().default("ollama"),
  DEFAULT_EMBEDDINGS_API_KEY: z.string().optional(),
  DEFAULT_EMBEDDINGS_MODEL: z.string().nonempty().default("nomic-embed-text"),
  DEFAULT_EMBEDDINGS_URL: z.string().nonempty().default("http://localhost:11434"),

  // AGENT LIMITS
  AGENT_MAX_RETRIES: z.coerce.number().min(0).default(3),
  AGENT_MAX_REPLANS: z.coerce.number().min(0).default(2),
});

const parsedEnv = envSchema.safeParse(process.env);

if (!parsedEnv.success) {
  throw new Error(
    `Invalid environment variables:\n${JSON.stringify(
      parsedEnv.error.issues,
      null,
      2,
    )}`,
  );
}

const envVars = parsedEnv.data;

const envConfig = {
  app: {
    port: envVars.PORT,
    nodeEnv: envVars.NODE_ENV,
    serviceName: envVars.SERVICE_NAME,
    serverType: envVars.SERVER_TYPE,
    cors: {
      origin: envVars.CORS_ORIGIN,
    },
  },
  auth: {
    jwtSecretKey: envVars.JWT_SECRET_KEY,
  },
  db: {
    auth: {
      url: envVars.AUTH_DATABASE_URL,
    },
    queue: {
      url: envVars.QUEUE_DATABASE_URL,
    },
  },
  aws: {
    region: envVars.AWS_REGION,
  },
  default: {
    admin: {
      email: envVars.DEFAULT_ADMIN_EMAIL,
      password: envVars.DEFAULT_ADMIN_PASSWORD,
    },
    org: {
      slug: envVars.DEFAULT_ORG_SLUG,
      name: envVars.DEFAULT_ORG_NAME,
    },
  },
  redis: {
    local: {
      host: envVars.REDIS_LOCAL_HOST,
      port: envVars.REDIS_LOCAL_PORT,
      password: envVars.REDIS_LOCAL_PASSWORD,
      db: envVars.REDIS_LOCAL_DB,
    },
    queue: {
      host: envVars.REDIS_QUEUE_HOST,
      port: envVars.REDIS_QUEUE_PORT,
      password: envVars.REDIS_QUEUE_PASSWORD,
      db: envVars.REDIS_QUEUE_DB,
    },
    cloud: {
      host: envVars.REDIS_CLOUD_HOST,
      port: envVars.REDIS_CLOUD_PORT,
      password: envVars.REDIS_CLOUD_PASSWORD,
      db: envVars.REDIS_CLOUD_DB,
    },
  },
  browser: {
    engine: envVars.BROWSER_ENGINE,
    poolSize: envVars.BROWSER_POOL_SIZE,
  },
  credentials: {
    encryptionKey: envVars.CREDENTIAL_ENCRYPTION_KEY,
  },
  providers: {
    llm: {
      provider: envVars.DEFAULT_LLM_PROVIDER,
      apiKey: envVars.DEFAULT_LLM_API_KEY,
      model: envVars.DEFAULT_LLM_MODEL,
      url: envVars.DEFAULT_LLM_URL,
    },
    embeddings: {
      provider: envVars.DEFAULT_EMBEDDINGS_PROVIDER,
      apiKey: envVars.DEFAULT_EMBEDDINGS_API_KEY,
      model: envVars.DEFAULT_EMBEDDINGS_MODEL,
      url: envVars.DEFAULT_EMBEDDINGS_URL,
    },
    vectorStore: {
      provider: envVars.DEFAULT_VECTOR_STORE_PROVIDER,
      url: envVars.DEFAULT_VECTOR_STORE_URL,
      collection: envVars.DEFAULT_VECTOR_STORE_COLLECTION,
      apiKey: envVars.DEFAULT_VECTOR_STORE_API_KEY,
    },
  },
  agent: {
    maxRetries: envVars.AGENT_MAX_RETRIES,
    maxReplans: envVars.AGENT_MAX_REPLANS,
  },
} as const;

export default envConfig;
