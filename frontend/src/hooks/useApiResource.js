import { useCallback, useEffect, useRef, useState } from "react";
import api from "../services/api";

export default function useApiResource(url, initialData, errorMessage) {
    const requestId = useRef({ value: 0 });
    const [resource, setResource] = useState({ url, data: initialData, loading: true, error: "" });

    const load = useCallback(
        async (signal) => {
            const id = ++requestId.current.value;
            try {
                const response = await api.get(url, { signal });
                if (!signal?.aborted && id === requestId.current.value) {
                    setResource({ url, data: response.data.data, loading: false, error: "" });
                }
            } catch (error) {
                if (!signal?.aborted && id === requestId.current.value) {
                    setResource((current) => ({
                        ...current,
                        url,
                        data: current.url === url ? current.data : null,
                        loading: false,
                        error: error.response?.data?.message || errorMessage
                    }));
                }
            }
        },
        [url, errorMessage]
    );

    useEffect(() => {
        const controller = new AbortController();
        const request = requestId.current;
        load(controller.signal);
        return () => {
            controller.abort();
            request.value++;
        };
    }, [load]);

    const reload = useCallback(() => {
        setResource((current) => ({ ...current, loading: true, error: "" }));
        return load();
    }, [load]);

    const setData = useCallback((update) => {
        setResource((current) => ({ ...current, data: typeof update === "function" ? update(current.data) : update }));
    }, []);

    const current = resource.url === url;
    return {
        data: current ? resource.data : initialData,
        loading: !current || resource.loading,
        error: current ? resource.error : "",
        reload,
        setData
    };
}
