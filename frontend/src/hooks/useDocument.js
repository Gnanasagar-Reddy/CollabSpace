import useApiResource from "./useApiResource";

export default function useDocument(documentId) {
    const { data, loading, error, reload } = useApiResource(
        "/documents/" + documentId,
        null,
        "Failed to load this document. Please try again."
    );
    return {
        document: data?.document || null,
        userRole: data?.role || null,
        collaborators: data?.document?.collaborators || [],
        loading,
        error,
        reload
    };
}
