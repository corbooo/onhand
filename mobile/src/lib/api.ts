import { supabase } from "@/lib/supabase";

const API_URL = process.env.EXPO_PUBLIC_API_URL;

export async function apiGet<T>(path: string): Promise<T> {
    const { data, error } = await supabase.auth.getSession();

    if (error) throw error;
    if (!data.session) throw new Error("Not signed in");
    if (!API_URL) throw new Error("API URL not configued");

    const response = await fetch(`${API_URL}${path}`, {
        headers: {
            Authorization: `Bearer ${data.session.access_token}`,
        },
    });

    if (!response.ok) {
        throw new Error(`API request failed: ${response.status}`);
    }

    return (await response.json()) as T;
}

export async function apiPost<T>(path: string, body: object): Promise<T> {
    const { data, error } = await supabase.auth.getSession();

    if (error) throw error;
    if(!data.session) throw new Error("Not signed in");
    if (!API_URL) throw new Error("API URL not configured");

    const response = await fetch(`${API_URL}${path}`, {
        method: "POST",
        headers: {
            Authorization: `Bearer ${data.session.access_token}`,
            "Content-Type": "application/json",
        },
        body: JSON.stringify(body),
    });

    if (!response.ok) {
        throw new Error(`API request failed: ${response.status}`);
    }

    return (await response.json()) as T;
}