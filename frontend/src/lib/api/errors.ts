export type ApiErrorCode =
  | "unauthorized" // not logged in
  | "forbidden" // logged in, not allowed
  | "not_found"
  | "validation"
  | "conflict" // e.g. double booking, editing an approved note
  | "not_implemented";

export class ApiError extends Error {
  constructor(
    public readonly code: ApiErrorCode,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export const isApiError = (e: unknown): e is ApiError => e instanceof ApiError;
