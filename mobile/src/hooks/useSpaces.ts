import { useCallback, useState } from "react";
import { useFocusEffect } from "expo-router";
import { useAuth } from "@/context/AuthContext";
import { apiGet } from "@/lib/api";


type Space = {
    id: string;
    name: string;
    is_personal: boolean;
}

export function useSpaces() {
    const { session, loading: authLoading } = useAuth();
    const userId = session?.user.id;

    const [spaces, setSpaces] = useState<Space[]>([]);
    const [loading, setLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);

    useFocusEffect(
        useCallback(() => {
            let active = true;

            setSpaces([]);
            setError(null);

            if (authLoading || !userId) {
                setLoading(authLoading);
                return;
            }

            setLoading(true);

            apiGet<Space[]>("/spaces")
                .then((data) => {
                    if (active) setSpaces(data);
                })
                .catch((error) => {
                    if (active) setError(error.message);
                })
                .finally(() => {
                    if (active) setLoading(false);
                });
            
            return () => {
                active = false;
            };
        }, [userId, authLoading])
    );

    return { spaces, loading, error, userId, authLoading }
}