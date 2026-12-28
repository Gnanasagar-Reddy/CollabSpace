import { useContext, useState } from "react";
import { AuthContext } from "../../context/AuthContext";
import { getUserProfile } from "../../utils/userProfile";
import EditorIcon from "./EditorIcon";
import EditorPopover from "./EditorPopover";
import OnlineUsers from "./OnlineUsers";
import ThemeToggle from "../common/ThemeToggle";

function DocumentHeader({
    title,
    role,
    editingTitle,
    newTitle,
    setNewTitle,
    startRename,
    renameDocument,
    cancelRename,
    renameMessage,
    onDelete,
    deleting,
    onSave,
    saving,
    onBack,
    onShare,
    onShowCollaborators,
    onShowHistory,
    onlineUsers,
    syncStatus
}) {
    const { user } = useContext(AuthContext);
    const { name, initial } = getUserProfile(user);
    const [menu, setMenu] = useState(null);
    const toggle = (type) => (event) => setMenu(menu?.type === type ? null : { type, anchor: event.currentTarget });
    const act = (action) => () => {
        setMenu(null);
        action();
    };
    const owner = role === "owner";
    const synced = syncStatus === "Synced";

    return (
        <header className="doc-header">
            {editingTitle ? (
                <form
                    className="doc-rename"
                    onSubmit={(event) => {
                        event.preventDefault();
                        renameDocument();
                    }}
                >
                    <input
                        aria-label="Document title"
                        autoFocus
                        value={newTitle}
                        onChange={(e) => setNewTitle(e.target.value)}
                        onKeyDown={(e) => {
                            if (e.key === "Escape") cancelRename();
                        }}
                    />
                    <button className="doc-primary">Save</button>
                    <button type="button" onClick={cancelRename}>
                        Cancel
                    </button>
                    {renameMessage && <p role="alert">{renameMessage}</p>}
                </form>
            ) : (
                <>
                    <button title="Back to dashboard" aria-label="Back to dashboard" onClick={onBack}>
                        <EditorIcon name="back" size={21} />
                    </button>
                    <svg className="doc-logo" width="32" height="38" viewBox="0 0 32 38" aria-hidden="true">
                        <path d="M5 1h15l10 10v22q0 4-4 4H5q-4 0-4-4V5q0-4 4-4" fill="#4f52d7" />
                        <path d="M20 1v10h10" fill="#b4bcff" />
                        <path d="M8 17h15M8 22h15M8 27h9" stroke="white" strokeWidth="2" strokeLinecap="round" />
                    </svg>
                    <div className="doc-identity">
                        <div>
                            <h1 title={title}>{title || "Untitled Document"}</h1>
                            {owner && (
                                <button title="Rename document" aria-label="Rename document" onClick={startRename}>
                                    <EditorIcon name="pencil" size={15} />
                                </button>
                            )}
                        </div>
                        <div className="doc-meta">
                            <span>{role === "viewer" ? "View only" : "Editing"}</span>
                            <span className="doc-sync" data-state={syncStatus} role="status">
                                {synced && <EditorIcon name="cloud" size={16} />}
                                {syncStatus}
                            </span>
                        </div>
                    </div>
                    <button
                        className="doc-presence"
                        aria-label={"Online users: " + onlineUsers.length}
                        title="Online users"
                        onClick={toggle("people")}
                        aria-expanded={menu?.type === "people"}
                    >
                        {onlineUsers.length ? (
                            onlineUsers.slice(0, 3).map((person) => (
                                <span key={person.id} className="doc-avatar">
                                    {person.name?.[0]?.toUpperCase() || "U"}
                                </span>
                            ))
                        ) : (
                            <EditorIcon name="users" />
                        )}
                        <span>
                            {onlineUsers.length > 3
                                ? "+" + (onlineUsers.length - 3)
                                : onlineUsers.length === 0
                                  ? "0"
                                  : ""}
                        </span>
                    </button>
                    <button
                        className="doc-history"
                        title="Version history"
                        aria-label="Version history"
                        onClick={onShowHistory}
                    >
                        <EditorIcon name="history" size={21} />
                    </button>
                    {role !== "viewer" && (
                        <button
                            className="doc-save"
                            onClick={onSave}
                            disabled={saving}
                            title="Save and exit"
                            aria-label="Save and exit"
                        >
                            <EditorIcon name="save" />
                            <span>{saving ? "Saving…" : "Save & exit"}</span>
                        </button>
                    )}
                    {owner && (
                        <button
                            className="doc-primary"
                            aria-label="Share document"
                            title="Share document"
                            onClick={onShare}
                        >
                            <EditorIcon name="share" />
                            <span>Share</span>
                        </button>
                    )}
                    <button
                        className="doc-profile"
                        aria-label="Account options"
                        title={name}
                        aria-expanded={menu?.type === "profile"}
                        onClick={toggle("profile")}
                    >
                        {initial}
                    </button>
                    {menu && (
                        <EditorPopover
                            className={`doc-popup doc-options${menu.type === "profile" ? " doc-overlay-panel" : ""}`}
                            anchor={menu.anchor}
                            onClose={() => setMenu(null)}
                        >
                            {menu.type === "people" ? (
                                <OnlineUsers users={onlineUsers} />
                            ) : (
                                <>
                                    <div className="doc-account">
                                        <div>
                                            <strong>{name}</strong>
                                            <span>{role}</span>
                                        </div>
                                        <ThemeToggle />
                                    </div>
                                    <button onClick={act(onShowHistory)}>
                                        <EditorIcon name="history" />
                                        Version history
                                    </button>
                                    <button onClick={act(onShowCollaborators)}>
                                        <EditorIcon name="users" />
                                        Members
                                    </button>
                                    {owner && (
                                        <>
                                            <button onClick={act(onShare)}>
                                                <EditorIcon name="share" />
                                                Share
                                            </button>
                                            <button onClick={act(startRename)}>
                                                <EditorIcon name="pencil" />
                                                Rename document
                                            </button>
                                            <button className="doc-danger" onClick={act(onDelete)} disabled={deleting}>
                                                <EditorIcon name="trash" />
                                                Delete document
                                            </button>
                                        </>
                                    )}
                                </>
                            )}
                        </EditorPopover>
                    )}
                </>
            )}
        </header>
    );
}
export default DocumentHeader;
