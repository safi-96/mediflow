import { ApiError } from "./errors";
import type { ApiClient } from "./types";

/**
 * Placeholder for the FastAPI-backed client (Phase 4). Every call throws until implemented.
 * A Proxy keeps this file tiny while still satisfying the ApiClient type.
 */
function notImplemented(path: string): never {
  throw new ApiError(
    "not_implemented",
    `HTTP API not implemented yet (${path}). Set NEXT_PUBLIC_API_MODE=mock.`,
  );
}

function stub(path: string[] = []): unknown {
  return new Proxy(() => undefined, {
    get: (_t, prop) => (typeof prop === "string" ? stub([...path, prop]) : undefined),
    apply: () => notImplemented(path.join(".")),
  });
}

export const httpApi = stub() as ApiClient;
