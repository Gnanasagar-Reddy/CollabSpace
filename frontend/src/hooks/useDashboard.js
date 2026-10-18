import { useState } from "react";
import api from "../services/api";
import useApiResource from "./useApiResource";

export default function useDashboard() {
    const {
        data: documents,
        setData: setDocuments,
        loading,
        error: loadError,
        reload: fetchDocuments
    } = useApiResource("/documents", [], "Unable to load documents. Please try again.");
    const [deletingId, setDeletingId] = useState(null);
    const [deleteError, setDeleteError] = useState("");

    const deleteDocument = async (documentId) => {
        if (deletingId || !window.confirm("Are you sure you want to delete this document?")) return;
        try {
            setDeleteError("");
            setDeletingId(documentId);
            await api.delete("/documents/" + documentId);
            setDocuments((current) => current.filter((document) => document._id !== documentId));
        } catch (error) {
            setDeleteError(error.response?.data?.message || "Unable to delete this document. Please try again.");
        } finally {
            setDeletingId(null);
        }
    };

    return {
        documents: documents || [],
        loading,
        deletingId,
        loadError,
        deleteError,
        clearDeleteError: () => setDeleteError(""),
        fetchDocuments,
        deleteDocument
    };
}
