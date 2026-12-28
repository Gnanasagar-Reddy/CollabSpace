import { useState } from "react";
import { useEditorState } from "@tiptap/react";
import EditorPopover from "./EditorPopover";
import EditorIcon from "./EditorIcon";

const fonts = ["Arial", "Calibri", "Georgia", "Times New Roman", "Verdana", "Courier New", "Trebuchet MS"];
const sizes = [8, 9, 10, 11, 12, 14, 16, 18, 20, 24, 28, 32, 36, 48, 60, 72];
const colors = [
    "#111827",
    "#475569",
    "#4f46e5",
    "#2563eb",
    "#0f766e",
    "#15803d",
    "#b45309",
    "#be123c",
    "#7e22ce",
    "#db2777"
];
const highlights = [
    "#fef08a",
    "#bbf7d0",
    "#bae6fd",
    "#ddd6fe",
    "#fecdd3",
    "#fed7aa",
    "#a5f3fc",
    "#e2e8f0",
    "#fbcfe8",
    "#d9f99d"
];
const alignments = ["left", "center", "right", "justify"];

function Tool({ label, icon, children, active, ...props }) {
    return (
        <button type="button" title={label} aria-label={label} aria-pressed={active} {...props}>
            {icon && <EditorIcon name={icon} />}
            {children}
        </button>
    );
}

function formatting({ editor }) {
    const style = editor.getAttributes("textStyle");
    const level = editor.getAttributes("heading").level || 0;
    const size = parseFloat(style.fontSize);
    return {
        font: style.fontFamily?.replace(/^["']|["']$/g, "") || "Arial",
        size: size
            ? Math.round(size * (style.fontSize.endsWith("px") ? 0.75 : 1))
            : [12, 26, 20, 16, 14, 13, 12][level] || 12,
        color: style.color,
        highlight: editor.getAttributes("highlight").color,
        block: level,
        align: alignments.find((a) => editor.isActive({ textAlign: a })) || "left",
        undo: editor.can().undo(),
        redo: editor.can().redo(),
        ...Object.fromEntries(
            [
                "bold",
                "italic",
                "underline",
                "strike",
                "link",
                "code",
                "bulletList",
                "orderedList",
                "taskList",
                "table",
                "blockquote",
                "codeBlock"
            ].map((key) => [key, editor.isActive(key)])
        )
    };
}

export default function EditorToolbar({
    editor,
    userRole,
    zoom,
    setZoom,
    spellCheck,
    toggleSpellCheck,
    outlineOpen,
    toggleOutline
}) {
    const [menu, setMenu] = useState(null);
    const [url, setUrl] = useState("");
    const state = useEditorState({ editor, selector: formatting });
    const viewing = userRole === "viewer";
    const close = () => setMenu(null);
    const open = (name) => (event) => {
        if (name === "link") setUrl(editor.getAttributes("link").href || "https://");
        // When switching from More to a submenu, keep the visible More button as the anchor.
        setMenu(
            menu?.name === name ? null : { name, anchor: menu?.name === "more" ? menu.anchor : event.currentTarget }
        );
    };
    const run = (fn) => () => {
        if (!editor.isEditable) return;
        fn(editor.chain().focus()).run();
        close();
    };
    const resize = (size) => run((chain) => chain.setFontSize(Math.min(96, Math.max(6, size)) + "pt"));
    const sizeChoices = sizes.includes(state.size) ? sizes : [...sizes, state.size].sort((a, b) => a - b);
    const zoomControl = (
        <select
            value={zoom}
            aria-label="Zoom"
            onChange={(e) => {
                setZoom(Number(e.target.value));
                close();
            }}
        >
            {[50, 75, 90, 100, 110, 125, 150, 175, 200].map((value) => (
                <option key={value} value={value}>
                    {value}%
                </option>
            ))}
        </select>
    );
    const typography = (
        <>
            <select
                aria-label="Text style"
                value={state.block}
                onChange={(e) => {
                    const level = Number(e.target.value);
                    run((chain) => (level ? chain.setHeading({ level }) : chain.setParagraph()))();
                }}
            >
                <option value="0">Normal text</option>
                {[1, 2, 3, 4, 5, 6].map((n) => (
                    <option key={n} value={n}>
                        Heading {n}
                    </option>
                ))}
            </select>
            <select
                aria-label="Font family"
                value={state.font}
                onChange={(e) => run((chain) => chain.setFontFamily(e.target.value))()}
            >
                {!fonts.includes(state.font) && <option>{state.font}</option>}
                {fonts.map((font) => (
                    <option key={font} style={{ fontFamily: font }}>
                        {font}
                    </option>
                ))}
            </select>
            <div className="doc-size">
                <Tool label="Decrease font size" disabled={state.size <= 6} onClick={resize(state.size - 1)}>
                    −
                </Tool>
                <select
                    aria-label="Font size in points"
                    value={state.size}
                    onChange={(e) => resize(Number(e.target.value))()}
                >
                    {sizeChoices.map((size) => (
                        <option key={size}>{size}</option>
                    ))}
                </select>
                <Tool label="Increase font size" disabled={state.size >= 96} onClick={resize(state.size + 1)}>
                    +
                </Tool>
            </div>
        </>
    );
    const extra = (
        <>
            <Tool label="Strikethrough" active={state.strike} onClick={run((c) => c.toggleStrike())}>
                <s>S</s>
            </Tool>
            <Tool label="Text color" onClick={open("color")}>
                <strong className="doc-color" style={{ borderColor: state.color || "currentColor" }}>
                    A
                </strong>
            </Tool>
            <Tool label="Highlight color" onClick={open("highlight")}>
                <span className="doc-color" style={{ borderColor: state.highlight || "#facc15" }}>
                    <EditorIcon name="highlight" />
                </span>
            </Tool>
            <Tool label="Add or edit link" icon="link" active={state.link} onClick={open("link")} />
            <Tool label="Alignment" icon={state.align} onClick={open("alignment")}>
                <EditorIcon name="down" size={12} />
            </Tool>
            <Tool
                label="Bullet list"
                icon="bullet"
                active={state.bulletList}
                onClick={run((c) => c.toggleBulletList())}
            />
            <Tool
                label="Numbered list"
                icon="numbers"
                active={state.orderedList}
                onClick={run((c) => c.toggleOrderedList())}
            />
            <Tool label="Checklist" icon="task" active={state.taskList} onClick={run((c) => c.toggleTaskList())} />
            <Tool label="Table" icon="table" active={state.table} onClick={open("table")} />
            <Tool label="Clear formatting" icon="clear" onClick={run((c) => c.clearNodes().unsetAllMarks())} />
        </>
    );
    const highlight = menu?.name === "highlight";

    return (
        <div className="doc-tools" role="toolbar" aria-label="Document tools">
            <Tool icon="outline" label="Document outline" active={outlineOpen} onClick={toggleOutline} />
            <i />
            {viewing ? (
                <>
                    {zoomControl}
                    <span>View only</span>
                </>
            ) : (
                <>
                    <Tool icon="undo" label="Undo (Ctrl+Z)" disabled={!state.undo} onClick={run((c) => c.undo())} />
                    <Tool
                        icon="redo"
                        label="Redo (Ctrl+Shift+Z)"
                        disabled={!state.redo}
                        onClick={run((c) => c.redo())}
                    />
                    <div className="doc-standard">
                        <i />
                        {zoomControl}
                        <i />
                        {typography}
                    </div>
                    <i />
                    <Tool label="Bold (Ctrl+B)" active={state.bold} onClick={run((c) => c.toggleBold())}>
                        <b>B</b>
                    </Tool>
                    <Tool label="Italic (Ctrl+I)" active={state.italic} onClick={run((c) => c.toggleItalic())}>
                        <em>I</em>
                    </Tool>
                    <Tool label="Underline (Ctrl+U)" active={state.underline} onClick={run((c) => c.toggleUnderline())}>
                        <u>U</u>
                    </Tool>
                    <div className="doc-wide">{extra}</div>
                    <Tool
                        label="More formatting"
                        icon="more"
                        aria-expanded={menu?.name === "more"}
                        onClick={open("more")}
                    />
                </>
            )}
            {menu && !viewing && (
                <EditorPopover
                    anchor={menu.anchor}
                    onClose={close}
                    className="doc-popup doc-format-menu"
                    role="dialog"
                    aria-label="Formatting options"
                >
                    {menu.name === "more" && (
                        <>
                            <div className="doc-compact">
                                {zoomControl}
                                {typography}
                            </div>
                            <div className="doc-overflow">{extra}</div>
                            <Tool label="Quote" active={state.blockquote} onClick={run((c) => c.toggleBlockquote())}>
                                Quote
                            </Tool>
                            <Tool label="Inline code" active={state.code} onClick={run((c) => c.toggleCode())}>
                                Inline code
                            </Tool>
                            <Tool label="Code block" active={state.codeBlock} onClick={run((c) => c.toggleCodeBlock())}>
                                Code block
                            </Tool>
                            <Tool label="Horizontal line" onClick={run((c) => c.setHorizontalRule())}>
                                Horizontal line
                            </Tool>
                            <Tool
                                label="Spell check"
                                active={spellCheck}
                                onClick={() => {
                                    close();
                                    toggleSpellCheck();
                                }}
                            >
                                Spell check {spellCheck ? "on" : "off"}
                            </Tool>
                        </>
                    )}
                    {menu.name === "alignment" &&
                        alignments.map((a) => (
                            <Tool
                                key={a}
                                icon={a}
                                label={"Align " + a}
                                active={state.align === a}
                                onClick={run((c) => c.setTextAlign(a))}
                            />
                        ))}
                    {menu.name === "table" &&
                        (state.table ? (
                            <>
                                <button onClick={run((c) => c.addRowAfter())}>Add row</button>
                                <button onClick={run((c) => c.addColumnAfter())}>Add column</button>
                                <button onClick={run((c) => c.deleteRow())}>Delete row</button>
                                <button onClick={run((c) => c.deleteColumn())}>Delete column</button>
                                <button className="doc-danger" onClick={run((c) => c.deleteTable())}>
                                    Delete table
                                </button>
                            </>
                        ) : (
                            [2, 3, 4].map((n) => (
                                <button
                                    key={n}
                                    onClick={run((c) => c.insertTable({ rows: n, cols: n, withHeaderRow: true }))}
                                >
                                    Insert {n} × {n} table
                                </button>
                            ))
                        ))}
                    {(highlight || menu.name === "color") && (
                        <div className="doc-palette">
                            {(highlight ? highlights : colors).map((color) => (
                                <button
                                    key={color}
                                    aria-label={"Set " + (highlight ? "highlight" : "text") + " color " + color}
                                    style={{ backgroundColor: color }}
                                    onClick={run((c) => (highlight ? c.setHighlight({ color }) : c.setColor(color)))}
                                />
                            ))}
                            <button onClick={run((c) => (highlight ? c.unsetHighlight() : c.unsetColor()))}>
                                Clear
                            </button>
                        </div>
                    )}
                    {menu.name === "link" && (
                        <form
                            onSubmit={(e) => {
                                e.preventDefault();
                                const href = url.trim();
                                run((c) =>
                                    href
                                        ? c.extendMarkRange("link").setLink({ href })
                                        : c.extendMarkRange("link").unsetLink()
                                )();
                            }}
                        >
                            <label>
                                Link URL
                                <input
                                    autoFocus
                                    value={url}
                                    onChange={(e) => setUrl(e.target.value)}
                                    placeholder="https://example.com"
                                />
                            </label>
                            <button className="doc-primary">Apply</button>
                            {state.link && (
                                <button type="button" onClick={run((c) => c.extendMarkRange("link").unsetLink())}>
                                    Remove link
                                </button>
                            )}
                        </form>
                    )}
                </EditorPopover>
            )}
        </div>
    );
}
