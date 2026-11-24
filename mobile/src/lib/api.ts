import { supabase } from "@/lib/supabase";

const API_URL = process.env.EXPO_PUBLIC_API_URL;

async function apiRequest<T>(
  path: string,
  method: "GET" | "POST" | "PATCH" | "DELETE",
  body?: object,
): Promise<T> {
  const { data, error } = await supabase.auth.getSession();

  if (error) throw error;
  if (!data.session) throw new Error("Not signed in");
  if (!API_URL) throw new Error("API URL not configured");

  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: {
      Authorization: `Bearer ${data.session.access_token}`,
      ...(body ? { "Content-Type": "application/json" } : {}),
    },
    ...(body ? { body: JSON.stringify(body) } : {}),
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
      throw new Error(payload.detail);
    }

    throw new Error(
      response.status >= 500
        ? "The server is temporarily unavailable. Please try again."
        : `API request failed: ${response.status}`,
    );
  }

  if (response.status === 204) {
    return undefined as T;
  }

  return (await response.json()) as T;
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
