const StarterKit = require("@tiptap/starter-kit").default;
const Underline = require("@tiptap/extension-underline").default;
const Link = require("@tiptap/extension-link").default;
const Highlight = require("@tiptap/extension-highlight").default;
const TextAlign = require("@tiptap/extension-text-align").default;
const { TextStyle, FontFamily, FontSize } = require("@tiptap/extension-text-style");
const { Color } = require("@tiptap/extension-color");
const TaskList = require("@tiptap/extension-task-list").default;
const TaskItem = require("@tiptap/extension-task-item").default;
const { Table } = require("@tiptap/extension-table");
const TableRow = require("@tiptap/extension-table-row").default;
const TableHeader = require("@tiptap/extension-table-header").default;
const TableCell = require("@tiptap/extension-table-cell").default;

const editorExtensions = [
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
    Table.configure({
        resizable: false
    }),
    TableRow,
    TableHeader,
    TableCell
];

module.exports = editorExtensions;
