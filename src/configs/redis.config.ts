// REDIS CONFIG FILE

/*----------------------------------
- IMPORTS
----------------------------------*/

// IOREDIS
import IORedis from "ioredis";

// CONFIG
import envConfigs from "@/configs/env.config";

/*----------------------------------
- CONNECTIONS
----------------------------------*/

// Local Redis — ephemeral, single-server data (temp cache, in-process state)
export const redisLocal = new IORedis({
  host: envConfigs.redis.local.host,
  port: envConfigs.redis.local.port,
  password: envConfigs.redis.local.password,
  db: envConfigs.redis.local.db,
  maxRetriesPerRequest: null,
});

// Queue Redis — dedicated to BullMQ job queues and workers
export const redisQueue = new IORedis({
  host: envConfigs.redis.queue.host,
  port: envConfigs.redis.queue.port,
  password: envConfigs.redis.queue.password,
  db: envConfigs.redis.queue.db,
  maxRetriesPerRequest: null, // required by BullMQ
});

// Cloud Redis — shared state across all server instances (sessions, locks, pub/sub)
export const redisCloud = new IORedis({
  host: envConfigs.redis.cloud.host,
  port: envConfigs.redis.cloud.port,
  password: envConfigs.redis.cloud.password,
  db: envConfigs.redis.cloud.db,
  maxRetriesPerRequest: null,
});
