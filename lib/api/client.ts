export const API_URL = (
  process.env.NEXT_PUBLIC_API_URL ?? (process.env.NODE_ENV === "production" ? "" : "http://localhost:8081")
).replace(/\/$/, "");
export const SESSION_EXPIRED_EVENT = "contextly:session-expired";

export class ApiError extends Error {
  readonly status: number;
  readonly details: unknown;
  constructor(status: number, message: string, details?: unknown) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

export async function api<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !(options.body instanceof FormData))
    headers.set("Content-Type", "application/json");
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers,
    credentials: "include",
  });
  if (response.status === 204) return undefined as T;
  let data: unknown;
  let parsed = false;
  try {
    data = await response.json();
    parsed = true;
  } catch {
    data = null;
  }
  if (!response.ok) {
    if (response.status === 401 && typeof window !== "undefined")
      window.dispatchEvent(new Event(SESSION_EXPIRED_EVENT));
    const body = data as { error?: unknown; details?: unknown } | null;
    throw new ApiError(
      response.status,
      typeof body?.error === "string"
        ? body.error
        : `Request failed (${response.status}). Please try again.`,
      body?.details,
    );
  }
  if (!parsed)
    throw new ApiError(
      response.status,
      "The server returned an unexpected response. Please retry.",
    );
  return data as T;
}

export function errorMessage(error: unknown): string {
  if (error instanceof ApiError) return error.message;
  return "Could not connect. Check your connection and try again.";
}

export function retryQuery(count: number, error: Error): boolean {
  return (
    !(error instanceof ApiError && error.status >= 400 && error.status < 500) &&
    count < 2
  );
}
