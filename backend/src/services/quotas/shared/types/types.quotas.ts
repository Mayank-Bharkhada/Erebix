// QUOTA TYPES FILE

/*----------------------------------
- TYPES
----------------------------------*/

export type QuotaLease = {
  runId: string;
  orgId: string;
  expiresAt: number;
  heartbeatAt: number;
};

export type AdmissionResult = {
  admitted: boolean;
  reason?: "QUOTA_EXCEEDED" | "QUOTA_UNAVAILABLE" | "DUPLICATE_RUN";
  lease?: QuotaLease;
};

export type QuotaConfig = {
  maxConcurrentRuns: number;
  dailyRunLimit: number;
};

export type QuotaUsage = {
  available: boolean;
  config: QuotaConfig;
  activeRuns: number;
  dailyRuns: number;
};
