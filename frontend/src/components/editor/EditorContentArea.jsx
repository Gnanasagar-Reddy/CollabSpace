import { useEffect, useMemo } from "react";
import { EditorContent, useEditorState } from "@tiptap/react";
import EditorIcon from "./EditorIcon";

function headings(doc) {
    const items = [];
    doc.descendants((node, pos) => {
        if (node.type.name === "heading" && node.textContent.trim()) {
            items.push({ title: node.textContent, level: node.attrs.level, pos });
        }
        return !node.isTextblock;
    });
    return items;
}

function Outline({ editor, doc, close }) {
    const items = useMemo(() => headings(doc), [doc]);
    useEffect(() => {
        const escape = (e) => {
            if (e.key === "Escape" && window.matchMedia("(max-width: 1279px)").matches) close();
        };
        document.addEventListener("keydown", escape);
        return () => {
            document.removeEventListener("keydown", escape);
        };
    }, [close]);
    const jump = (pos) => {
        editor.view.nodeDOM(pos)?.scrollIntoView({ block: "start", inline: "nearest" });
        if (window.matchMedia("(max-width: 1279px)").matches) close();
    };
    return (
        <>
            <button className="outline-shade" aria-label="Dismiss outline" onClick={close} />
            <nav className="doc-outline" aria-label="Document outline">
                <div>
                    <h2>Document outline</h2>
                    <button aria-label="Close outline" onClick={close}>
                        <EditorIcon name="close" size={16} />
                    </button>
                </div>
                {items.length === 0 && <p>Apply a heading style to add a section here.</p>}
                {items.map(({ pos, title, level }) => (
                    <button
                        key={pos}
                        title={title}
                        onClick={() => jump(pos)}
                        style={{ paddingLeft: 10 + (level - 1) * 12 }}
                    >
                        {title}
                    </button>
                ))}
            </nav>
        </>
    );
}

export default function EditorContentArea({ editor, userRole, zoom, outlineOpen, closeOutline }) {
    // Moving the caret shouldn't rescan the entire document.
    const doc = useEditorState({ editor, selector: ({ editor }) => editor.state.doc, equalityFn: Object.is });
    const { words, characters } = useMemo(
        () => ({
            words: editor.storage.characterCount.words({ node: doc }),
            characters: editor.storage.characterCount.characters({ node: doc })
        }),
        [editor, doc]
    );
    return (
        <div className={"editor-workspace" + (outlineOpen ? " with-outline" : "")}>
            {outlineOpen && <Outline editor={editor} doc={doc} close={closeOutline} />}
            <div className="doc-scroll" style={{ "--paper-width": (816 * zoom) / 100 + "px" }}>
                <div className="doc-sheet" style={{ zoom: zoom / 100 }}>
                    <div className="doc-ruler" aria-hidden="true">
                        <div className="doc-ruler-scale">
                            {[1, 2, 3, 4, 5, 6].map((inch) => (
                                <span key={inch} style={{ left: inch * 96 }}>
                                    {inch}
                                </span>
                            ))}
                        </div>
                    </div>
                    <div className="editor-page">
                        <EditorContent editor={editor} />
                    </div>
                </div>
            </div>
            <footer className="editor-status-bar">
                <span>{userRole === "viewer" ? "View only" : "Editing"}</span>
                <span>
                    {words.toLocaleString()} {words === 1 ? "word" : "words"} · {characters.toLocaleString()} characters
                </span>
                <span>{zoom}%</span>
            </footer>
            {characters > 200000 && (
                <p role="status" className="px-4 pb-14 text-sm text-amber-700">
                    This document exceeds the recommended 200,000 characters. Changes still sync, but editing may be
                    slower.
                </p>
            )}
        </div>
    );
}
