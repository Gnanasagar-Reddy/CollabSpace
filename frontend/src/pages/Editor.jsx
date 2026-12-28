import { useCallback, useRef, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import api from "../services/api";
import useDocument from "../hooks/useDocument";
import useDocumentSocket from "../hooks/useDocumentSocket";
import DocumentHeader from "../components/editor/DocumentHeader";
import DocumentDialog from "../components/editor/DocumentDialog";
import CollaborationEditor from "../components/editor/CollaborationEditor";
import ShareDocument from "../components/collaboration/ShareDocument";
import CollaboratorList from "../components/collaboration/CollaboratorList";
import ExitConfirmModal from "../components/editor/ExitConfirmModal";
import VersionHistory from "../components/editor/VersionHistory";

function Editor() {
    const { documentId } = useParams();
    const navigate = useNavigate();

    const collaborationSaveRef = useRef(null);

    const setCollaborationSave = useCallback((save) => {
        collaborationSaveRef.current = save;
    }, []);

    const { document, userRole, collaborators, loading, error, reload } = useDocument(documentId);

    const { onlineUsers } = useDocumentSocket(documentId, reload);

    const [editingTitle, setEditingTitle] = useState(false);

    const [newTitle, setNewTitle] = useState("");

    const [renameMessage, setRenameMessage] = useState("");

    const [deleting, setDeleting] = useState(false);
    const [dialog, setDialog] = useState(null);

    const [syncStatus, setSyncStatus] = useState("Connecting");
    const [saving, setSaving] = useState(false);

    const [showExitModal, setShowExitModal] = useState(false);

    const [showShare, setShowShare] = useState(false);

    const [showCollaborators, setShowCollaborators] = useState(false);

    const [showHistory, setShowHistory] = useState(false);

    const renameDocument = async () => {
        const title = newTitle.trim();

        if (!title) {
            setRenameMessage("Document name cannot be empty");

            return;
        }

        if (title === document.title) {
            setEditingTitle(false);
            return;
        }

        try {
            await api.put(`/documents/${documentId}`, {
                title
            });

            await reload();

            setEditingTitle(false);
            setNewTitle("");
            setRenameMessage("");
        } catch (error) {
            console.log(error.response?.data || error);

            setRenameMessage(error.response?.data?.message || "Failed to rename document");
        }
    };

    const startRename = () => {
        setNewTitle(document.title || "");

        setRenameMessage("");
        setEditingTitle(true);
    };

    const cancelRename = () => {
        setEditingTitle(false);
        setNewTitle("");
        setRenameMessage("");
    };

    const deleteDocument = async () => {
        setDialog(null);
        if (deleting || userRole !== "owner") return;

        try {
            setDeleting(true);

            await api.delete(`/documents/${documentId}`);

            navigate("/dashboard");
        } catch (error) {
            console.log(error.response?.data || error);

            setDialog({
                title: "Couldn’t delete document",
                message: error.response?.data?.message || "Please try again."
            });
        } finally {
            setDeleting(false);
        }
    };

    const saveDocument = async () => {
        if (saving) {
            return;
        }

        try {
            setSaving(true);

            if (!collaborationSaveRef.current) {
                throw new Error("The editor is still connecting. Please wait and try saving again.");
            }
            await collaborationSaveRef.current();

            await api.post(`/documents/${documentId}/save`);

            navigate("/dashboard", {
                state: {
                    message: "Document saved successfully"
                }
            });
        } catch (error) {
            console.log(error.response?.data || error);

            setDialog({
                title: "Couldn’t save document",
                message: error.response?.data?.message || error.message || "Please try again."
            });
        } finally {
            setSaving(false);
        }
    };

    const handleBack = () => {
        setShowExitModal(true);
    };

    const exitWithoutSaving = async () => {
        setShowExitModal(false);
        navigate("/dashboard");
    };

    if (!loading && error) {
        return (
            <div className="doc-loading flex min-h-screen items-center justify-center bg-gray-50 px-4">
                <div className="w-full max-w-md rounded-2xl border border-gray-200 bg-white p-6 text-center shadow-sm">
                    <h1 className="text-lg font-semibold text-gray-900">Unable to open document</h1>
                    <p role="alert" className="mt-3 text-sm text-gray-600">
                        {error}
                    </p>
                    <div className="mt-6 flex flex-wrap justify-center gap-3">
                        <button
                            type="button"
                            onClick={() => navigate("/dashboard")}
                            className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 transition hover:bg-gray-50"
                        >
                            Back to dashboard
                        </button>
                        <button
                            type="button"
                            onClick={reload}
                            className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white transition hover:bg-indigo-700"
                        >
                            Retry
                        </button>
                    </div>
                </div>
            </div>
        );
    }

    if (loading || !document) {
        return (
            <div className="doc-loading flex min-h-screen items-center justify-center bg-gray-50">
                <div className="text-center">
                    <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-gray-200 border-t-indigo-600" />

                    <p className="mt-3 text-sm text-gray-500">Loading document...</p>
                </div>
            </div>
        );
    }

    return (
        <div className="document-studio">
            <DocumentHeader
                title={document.title}
                role={userRole}
                onlineUsers={onlineUsers}
                syncStatus={syncStatus}
                editingTitle={editingTitle}
                newTitle={newTitle}
                setNewTitle={setNewTitle}
                startRename={startRename}
                renameDocument={renameDocument}
                cancelRename={cancelRename}
                renameMessage={renameMessage}
                onDelete={() =>
                    setDialog({
                        title: "Delete document?",
                        message: "Are you sure you want to delete this document?",
                        confirmDelete: true
                    })
                }
                deleting={deleting}
                onSave={saveDocument}
                saving={saving}
                onBack={handleBack}
                onShare={() => setShowShare(true)}
                onShowCollaborators={() => setShowCollaborators(true)}
                onShowHistory={() => setShowHistory(true)}
            />

            <main>
                <CollaborationEditor
                    documentId={documentId}
                    userRole={userRole}
                    onSaveReady={setCollaborationSave}
                    onSyncStatus={setSyncStatus}
                    collaborationVersion={document.collaborationVersion || 0}
                />
            </main>

            {dialog && (
                <DocumentDialog
                    title={dialog.title}
                    message={dialog.message}
                    onDismiss={() => setDialog(null)}
                    onConfirm={dialog.confirmDelete ? deleteDocument : undefined}
                />
            )}

            {/* Version history */}

            {showHistory && (
                <VersionHistory
                    documentId={documentId}
                    role={userRole}
                    onClose={() => setShowHistory(false)}
                    onRestored={async () => {
                        await reload();
                        setShowHistory(false);
                    }}
                />
            )}

            {/* Share modal */}

            {showShare && (
                <div
                    className="fixed inset-0 z-[100] flex items-center justify-center p-4"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            setShowShare(false);
                        }
                    }}
                >
                    <div className="doc-share-backdrop pointer-events-none absolute inset-0" />
                    <div
                        className="relative max-h-[calc(100dvh-2rem)] w-full max-w-xl overflow-y-auto rounded-2xl shadow-2xl"
                        onMouseDown={(event) => event.stopPropagation()}
                    >
                        <div className="relative">
                            <ShareDocument documentId={documentId} />

                            <button
                                type="button"
                                onClick={() => setShowShare(false)}
                                className="absolute right-5 top-5 flex h-8 w-8 items-center justify-center rounded-lg text-lg text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
                                aria-label="Close"
                            >
                                ×
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Collaborators modal */}

            {showCollaborators && (
                <div
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4 backdrop-blur-[2px]"
                    onMouseDown={(event) => {
                        if (event.target === event.currentTarget) {
                            setShowCollaborators(false);
                        }
                    }}
                >
                    <div
                        className="max-h-[calc(100dvh-2rem)] w-full max-w-2xl overflow-y-auto rounded-2xl"
                        onMouseDown={(event) => event.stopPropagation()}
                    >
                        <div className="relative">
                            <CollaboratorList
                                documentId={documentId}
                                role={userRole}
                                collaborators={collaborators}
                                onUpdate={reload}
                            />

                            <button
                                type="button"
                                onClick={() => setShowCollaborators(false)}
                                className="absolute right-5 top-5 flex h-8 w-8 items-center justify-center rounded-lg text-lg text-gray-400 transition hover:bg-gray-100 hover:text-gray-700"
                                aria-label="Close"
                            >
                                ×
                            </button>
                        </div>
                    </div>
                </div>
            )}

            {/* Exit modal */}

            {showExitModal && (
                <ExitConfirmModal
                    syncStatus={syncStatus}
                    canSave={userRole === "owner" || userRole === "editor"}
                    onSaveAndExit={saveDocument}
                    onExitWithoutSaving={exitWithoutSaving}
                    onCancel={() => setShowExitModal(false)}
                    saving={saving}
                />
            )}
        </div>
    );
}

export default Editor;
