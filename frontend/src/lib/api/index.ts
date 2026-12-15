import { httpApi } from "./httpApi";
import { createMockApi } from "./mockApi";
import type { ApiClient } from "./types";

export type ApiMode = "mock" | "http";

export const API_MODE: ApiMode = process.env.NEXT_PUBLIC_API_MODE === "http" ? "http" : "mock";

/** The one data source the UI talks to. Switch with NEXT_PUBLIC_API_MODE=mock|http. */
export const api: ApiClient = API_MODE === "http" ? httpApi : createMockApi();

export * from "./errors";
export type * from "./types";
