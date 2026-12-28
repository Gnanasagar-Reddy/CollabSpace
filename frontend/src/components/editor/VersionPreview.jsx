import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Underline from "@tiptap/extension-underline";
import Link from "@tiptap/extension-link";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import { TextStyle, FontFamily, FontSize, Color } from "@tiptap/extension-text-style";
import TaskList from "@tiptap/extension-task-list";
import TaskItem from "@tiptap/extension-task-item";
import { Table } from "@tiptap/extension-table";
import TableRow from "@tiptap/extension-table-row";
import TableHeader from "@tiptap/extension-table-header";
import TableCell from "@tiptap/extension-table-cell";

function VersionPreview({ content }) {
    const editor = useEditor({
        extensions: [
            StarterKit.configure({
                link: false,
                underline: false
            }),
            Underline,
            Link.configure({
                openOnClick: false,
                autolink: true,
                defaultProtocol: "https"
            }),
            Highlight.configure({ multicolor: true }),
            TextStyle,
            FontFamily,
            FontSize,
            Color,
            TextAlign.configure({
                types: ["heading", "paragraph"]
            }),
            TaskList,
            TaskItem.configure({ nested: true }),
            Table.configure({ resizable: false }),
            TableRow,
            TableHeader,
            TableCell
        ],
        content: content || "<p>No content available.</p>",
        editable: false,
        immediatelyRender: false,
        editorProps: {
            attributes: {
                class: "tiptap-editor"
            }
        }
    });

    if (!editor) {
        return null;
    }

    return <EditorContent editor={editor} />;
}

export default VersionPreview;
