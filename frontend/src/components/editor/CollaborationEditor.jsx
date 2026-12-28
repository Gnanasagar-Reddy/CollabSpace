import { useEffect, useState, useRef, useCallback } from "react";
import { useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Collaboration from "@tiptap/extension-collaboration";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle, FontFamily, FontSize, Color } from "@tiptap/extension-text-style";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import Placeholder from "@tiptap/extension-placeholder";
import CharacterCount from "@tiptap/extension-character-count";
import { Table } from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableHeader from "@tiptap/extension-table-header";
import TableCell from "@tiptap/extension-table-cell";
import { HocuspocusProvider } from "@hocuspocus/provider";
import * as Y from "yjs";
import EditorToolbar from "./EditorToolbar";
import EditorContentArea from "./EditorContentArea";
import { createCollaborationSaver } from "../../utils/collaborationSave";

const spellCheckKey = "collabspace:spellcheck";

function CollaborationEditor(props) {
    return <CollaborationSession key={`${props.documentId}:${props.collaborationVersion ?? 0}`} {...props} />;
}

function CollaborationSession({ documentId, userRole, onSaveReady, onSyncStatus, collaborationVersion = 0 }) {
    const [zoom, setZoom] = useState(100);
    const [spellCheck, setSpellCheck] = useState(() => localStorage.getItem(spellCheckKey) !== "false");
    const [outlineOpen, setOutlineOpen] = useState(() => window.matchMedia("(min-width: 1280px)").matches);
    useEffect(() => {
        const desktop = window.matchMedia("(min-width: 1280px)");
        const resize = () => setOutlineOpen(desktop.matches);
        desktop.addEventListener("change", resize);
        return () => desktop.removeEventListener("change", resize);
    }, []);
    const closeOutline = useCallback(() => setOutlineOpen(false), []);
    const [ydoc] = useState(() => new Y.Doc());
    const teardown = useRef({ timer: null });

    const editor = useEditor({
        extensions: [
            StarterKit.configure({
                link: false,
                underline: false,
                undoRedo: false
            }),

            Collaboration.configure({
                document: ydoc
            }),

            Underline,

            Link.configure({
                openOnClick: false,
                autolink: true,
                defaultProtocol: "https"
            }),

            Highlight.configure({
                multicolor: true
            }),

            TextStyle,
            FontFamily,
            FontSize,

            Color,

            TextAlign.configure({
                types: ["heading", "paragraph"]
            }),

            TaskList,

            TaskItem.configure({
                nested: true
            }),

            Placeholder.configure({
                placeholder: "Start writing, or choose a tool above…"
            }),

            CharacterCount.configure({
                // Never discard CRDT transactions: the counter is advisory only.
                limit: 0
            }),

            Table.configure({
                resizable: true
            }),

            TableRow,
            TableHeader,
            TableCell
        ],

        immediatelyRender: false,

        editable: userRole !== "viewer",

        editorProps: {
            attributes: {
                class: "tiptap-editor",
                spellcheck: String(spellCheck)
            }
        }
    });

    const toggleSpellCheck = () => {
        const enabled = !spellCheck;
        // Enable checking before restoring focus from the menu. Browsers scan
        // the focused editing root, and Tiptap applies React options later.
        editor.view.dom.setAttribute("spellcheck", String(enabled));
        editor.view.focus();
        setSpellCheck(enabled);
        localStorage.setItem(spellCheckKey, String(enabled));
    };

    useEffect(() => {
        if (!editor) {
            return;
        }

        editor.setEditable(userRole !== "viewer");
    }, [editor, userRole]);

    useEffect(() => {
        const lifecycle = teardown.current;
        clearTimeout(lifecycle.timer);
        // Effects run only for committed renders, unlike useMemo initializers.
        const provider = new HocuspocusProvider({
            url: import.meta.env.VITE_COLLABORATION_URL || "ws://localhost:1234",
            name: `document_${documentId}_v${collaborationVersion}`,
            document: ydoc,
            token: () => localStorage.getItem("accessToken")
        });
        // A sync acknowledgement covers the Yjs update, not a saved history version.
        const refreshSync = () => {
            if (!provider.isAuthenticated || provider.configuration.websocketProvider.status !== "connected") return;
            onSyncStatus(provider.synced && !provider.hasUnsyncedChanges ? "Synced" : "Syncing");
        };
        onSyncStatus("Connecting");
        provider.on("authenticated", refreshSync);
        provider.on("synced", refreshSync);
        provider.on("unsyncedChanges", refreshSync);
        provider.on("disconnect", () => onSyncStatus("Offline"));
        provider.on("authenticationFailed", () => onSyncStatus("Access denied"));
        const saver = createCollaborationSaver(provider, ydoc);
        onSaveReady(saver.flush);

        return () => {
            onSaveReady(null);
            saver.destroy();
            provider.destroy();
            // StrictMode immediately replays setup with the same editor/doc.
            lifecycle.timer = setTimeout(() => ydoc.destroy(), 0);
        };
    }, [onSaveReady, onSyncStatus, documentId, collaborationVersion, ydoc]);

    if (!editor) {
        return (
            <div className="flex min-h-[500px] items-center justify-center">
                <p className="text-sm text-gray-400">Loading editor...</p>
            </div>
        );
    }
    return (
        <>
            <EditorToolbar
                editor={editor}
                userRole={userRole}
                zoom={zoom}
                setZoom={setZoom}
                spellCheck={spellCheck}
                toggleSpellCheck={toggleSpellCheck}
                outlineOpen={outlineOpen}
                toggleOutline={() => setOutlineOpen((open) => !open)}
            />
            <EditorContentArea
                editor={editor}
                userRole={userRole}
                zoom={zoom}
                outlineOpen={outlineOpen}
                closeOutline={closeOutline}
            />
        </>
    );
}

export default CollaborationEditor;
