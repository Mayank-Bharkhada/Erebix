// BROWSER SHARED TYPES

/*----------------------------------
- IMPORTS
----------------------------------*/

// SHARED AI TYPES
import { NetworkRequest, SearchResult } from "@/services/ai/shared/types/types.ai";

/*----------------------------------
- TYPES
----------------------------------*/

// Proxy configuration for browser contexts
export type ProxyConfig = {
  host: string;
  port: number;
  username?: string;
  password?: string;
  protocol?: "http" | "https" | "socks4" | "socks5";
};

// Full fingerprint applied to a browser context
export type BrowserFingerprint = {
  userAgent: string;
  viewport: { width: number; height: number };
  locale: string;
  timezone: string;
  platform: string;
  canvasNoise: number;
  webglVendor: string;
  webglRenderer: string;
  audioContextSeed: number;
};

// Options passed to engine.launch()
export type EngineOptions = {
  fingerprint: BrowserFingerprint;
  proxy?: ProxyConfig;
  headless: boolean;
};

// Session metadata tracked by SessionManager
export type BrowserSession = {
  id: string;
  orgId: string;
  userId: string;
  domain: string;
  contextId: string;
  createdAt: Date;
  /** Durable Run this session belongs to (undefined for legacy ad-hoc sessions). */
  runId?: string;
  expiresAt?: number;
};

// Re-export shared types for convenience
export type { NetworkRequest, SearchResult };
