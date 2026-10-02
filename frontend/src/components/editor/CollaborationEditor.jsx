import {
    useEffect,
    useState,
    useRef
} from "react";
import { useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Collaboration from "@tiptap/extension-collaboration";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle } from "@tiptap/extension-text-style";
import { Color } from "@tiptap/extension-text-style";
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

function CollaborationEditor(props) {
    return <CollaborationSession key={`${props.documentId}:${props.collaborationVersion ?? 0}`} {...props} />;
}

function CollaborationSession({
    documentId,
    userRole,
    onSaveReady,
    collaborationVersion = 0
}) {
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

            Color,

            TextAlign.configure({
                types: [
                    "heading",
                    "paragraph"
                ]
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

        editable:
            userRole !== "viewer",

        editorProps: {
            attributes: {
                class: "tiptap-editor"
            }
        }
    });

    useEffect(() => {
        if (!editor) {
            return;
        }

        editor.setEditable(
            userRole !== "viewer"
        );
    }, [
        editor,
        userRole
    ]);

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
        const saver = createCollaborationSaver(provider, ydoc);
        onSaveReady(saver.flush);

        return () => {
            onSaveReady(null);
            saver.destroy();
            provider.destroy();
            // StrictMode immediately replays setup with the same editor/doc.
            lifecycle.timer = setTimeout(() => ydoc.destroy(), 0);
        };
    }, [
        onSaveReady,
        documentId,
        collaborationVersion,
        ydoc
    ]);

    if (!editor) {
        return (
            <div className="flex min-h-[500px] items-center justify-center">
                <p className="text-sm text-gray-400">
                    Loading editor...
                </p>
            </div>
        );
    }
    return (
        <div className="overflow-visible">

            <div className="sticky top-16 z-20">
                <EditorToolbar
                    editor={editor}
                    userRole={userRole}
                />
            </div>

            <EditorContentArea
                editor={editor}
                userRole={userRole}
            />

        </div>
    );
}

export default CollaborationEditor;
