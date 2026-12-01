import { supabase } from "@/lib/supabase";

const API_URL = process.env.EXPO_PUBLIC_API_URL;
const READ_TIMEOUT_MS = 20_000;

export class ApiError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function isConnectionError(error: unknown): boolean {
  return (
    error instanceof ApiError &&
    (error.status === null || error.status >= 500)
  );
}

async function apiRequest<T>(
  path: string,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  body?: object,
): Promise<T> {
  const { data, error } = await supabase.auth.getSession();

  if (error) throw error;
  if (!data.session) throw new Error("Not signed in");
  if (!API_URL) throw new Error("API URL not configured");

  const controller = new AbortController();

  const timeout = method === "GET" ? setTimeout(() => controller.abort(), READ_TIMEOUT_MS) : undefined;

  try {
    const response = await fetch(`${API_URL}${path}`, {
      method,
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${data.session.access_token}`,
        ...(body ? { "Content-Type": "application/json" } : {}),
      },
      ...(body ? { body: JSON.stringify(body) } : {}),
    }).catch(() => {
      throw new ApiError("Could not connect to the server.", null);
    });
    
    if (!response.ok) {
      const payload: unknown = await response.json().catch(() => null);
  
      if (
        response.status < 500 &&
        typeof payload === "object" &&
        payload !== null &&
        "detail" in payload &&
        typeof payload.detail === "string"
      ) {
        throw new ApiError(payload.detail, response.status);
      }

      throw new ApiError(
        response.status >= 500
          ? "The server is temporarily unavailable. Please try again."
          : `API request failed: ${response.status}`,
        response.status,
      );
    }
    
    if (response.status === 204) {
      return undefined as T;
    }
    
    return (await response.json()) as T;
  } catch (error) {
    if (controller.signal.aborted) {
      throw new ApiError("The server took too long to respond.", null);
    }

    throw error;
  } finally {
    clearTimeout(timeout);
  }



}

export function apiGet<T>(path: string): Promise<T> {
  return apiRequest<T>(path, "GET");
}

export function apiPost<T>(path: string, body: object): Promise<T> {
  return apiRequest<T>(path, "POST", body);
}

export function apiPatch<T>(path: string, body: object): Promise<T> {
  return apiRequest<T>(path, "PATCH", body);
}

export function apiDelete<T>(path: string): Promise<T> {
  return apiRequest<T>(path, "DELETE");
}
