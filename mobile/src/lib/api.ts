import { supabase } from "@/lib/supabase";

const API_URL = process.env.EXPO_PUBLIC_API_URL;
const READ_TIMEOUT_MS = 20_000;
const WRITE_TIMEOUT_MS = 45_000;

export class ApiError extends Error {
  readonly status: number | null;

  constructor(message: string, status: number | null) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

export function isConnectionError(error: unknown): boolean {
  return error instanceof ApiError && (error.status === null || error.status === 429 || error.status >= 500);
}

export function shouldReconcileMutation(error: unknown): boolean {
  return error instanceof ApiError && (error.status === null || error.status >= 500 || [401, 403, 404, 409].includes(error.status));
}

const WRITE_FAILURE_MESSAGE = "The change could not be confirmed. Check the latest data before retrying.";

async function apiRequest<T>(path: string, method: "GET" | "POST" | "PATCH" | "DELETE", body?: object, readOnly = false): Promise<T> {
  const { data, error } = await supabase.auth.getSession();

  if (error) throw error;
  if (!data.session) throw new Error("Not signed in");
  if (!API_URL) throw new Error("API URL not configured");

  const isUpload = body instanceof ArrayBuffer;
  const isRead = method === "GET" || readOnly;
  const controller = new AbortController();

  const timeout = setTimeout(() => controller.abort(), isRead && !isUpload ? READ_TIMEOUT_MS : WRITE_TIMEOUT_MS);

  try {
    const response = await fetch(`${API_URL}${path}`, {
      method,
      signal: controller.signal,
      headers: {
        Authorization: `Bearer ${data.session.access_token}`,
        ...(body ? { "Content-Type": isUpload ? "application/octet-stream" : "application/json" } : {}),
      },
      ...(body ? { body: isUpload ? body : JSON.stringify(body) } : {}),
    }).catch(() => {
      if (isUpload) throw new ApiError("Photo upload failed. Check your connection and choose the photo again.", null);
      throw new ApiError(isRead ? "Could not connect to the server." : WRITE_FAILURE_MESSAGE, null);
    });
    if (!response.ok) {
      const payload: unknown = await response.json().catch(() => null);

      if (
        (response.status < 500 || (isUpload && [503, 504].includes(response.status))) &&
        typeof payload === "object" &&
        payload !== null &&
        "detail" in payload &&
        typeof payload.detail === "string"
      ) {
        throw new ApiError(payload.detail, response.status);
      }

      throw new ApiError(
        response.status >= 500
          ? isRead
            ? "The server is temporarily unavailable. Please try again."
            : WRITE_FAILURE_MESSAGE
          : `API request failed: ${response.status}`,
        response.status,
      );
    }

    if (response.status === 204) {
      return undefined as T;
    }

    try {
      return (await response.json()) as T;
    } catch {
      throw new ApiError(isRead ? "Invalid server response." : WRITE_FAILURE_MESSAGE, 502);
    }
  } catch (error) {
    if (controller.signal.aborted) {
      throw new ApiError(isRead ? "The server took too long to respond." : WRITE_FAILURE_MESSAGE, null);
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

export function apiPostBytes<T>(path: string, body: ArrayBuffer): Promise<T> {
  return apiRequest<T>(path, "POST", body, true);
}
