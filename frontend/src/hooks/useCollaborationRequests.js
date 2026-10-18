import useApiResource from "./useApiResource";

export default function useCollaborationRequests() {
    const { data, loading, error, reload } = useApiResource(
        "/documents/share-requests",
        [],
        "Failed to load collaboration requests. Please try again."
    );
    return { requests: data || [], loading, error, fetchRequests: reload };
}
