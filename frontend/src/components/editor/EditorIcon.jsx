const paths = {
    back: "M20 12H4m7-7-7 7 7 7",
    pencil: "m4 16-1 5 5-1L21 7l-4-4ZM14 6l4 4",
    cloud: "M6 18a5 5 0 1 1 1-10 6 6 0 0 1 11 2 4 4 0 0 1 0 8M9 15l2 2 5-5",
    history: "M3 11a9 9 0 1 1 2 7M3 5v6h6m3-4v5l4 2",
    users: "M15 20v-1a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v1M12 7a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Zm4-3a3.5 3.5 0 0 1 0 7m2 3a5 5 0 0 1 4 5v1",
    share: "M14 20v-1a5 5 0 0 0-5-5H7a5 5 0 0 0-5 5v1M12 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm7 1v8m-4-4h8",
    save: "M5 3h11l5 5v13H3V3Zm2 0v6h9V3m-9 18v-8h10v8",
    trash: "M3 6h18M9 6V3h6v3m-10 0 1 15h12l1-15M10 10v7m4-7v7",
    outline: "M3 4h18v16H3zM9 4v16m3-11h6m-6 4h5",
    undo: "M8 5 3 10l5 5m-5-5h12a5 5 0 0 1 0 10h-3",
    redo: "m16 5 5 5-5 5m5-5H9a5 5 0 0 0 0 10h3",
    bullet: "M4 6h.5M4 12h.5M4 18h.5M9 6h12M9 12h12M9 18h12",
    numbers: "M3 5l2-1v6m-2 4q4-2 3 1l-3 4h4M10 7h11M10 17h11",
    task: "m2 6 2 2 4-4m-6 12 2 2 4-4m3-8h10m-10 10h10",
    left: "M3 5h18M3 10h11M3 15h18M3 20h11",
    center: "M3 5h18M7 10h10M3 15h18M7 20h10",
    right: "M3 5h18M10 10h11M3 15h18M10 20h11",
    justify: "M3 5h18M3 10h18M3 15h18M3 20h18",
    link: "M10 13a5 5 0 0 0 7 0l3-3a5 5 0 0 0-7-7l-2 2M14 11a5 5 0 0 0-7 0l-3 3a5 5 0 0 0 7 7l2-2",
    table: "M3 4h18v16H3zM3 9h18M3 14h18M9 4v16m6-16v16",
    highlight: "m5 14 10-11 6 6-10 10ZM3 19l3-3 3 3-2 2H3zM13 21h8",
    clear: "M4 5h15m-7 0L7 19m8-5 6 6m-6 0 6-6",
    more: "M5 11a1 1 0 1 1 0 2 1 1 0 0 1 0-2Zm7 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2Zm7 0a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z",
    close: "M6 6l12 12M6 18 18 6",
    down: "m6 9 6 6 6-6",
    check: "m4 12 5 5L20 6"
};

export default function EditorIcon({ name, size = 18 }) {
    return (
        <svg
            aria-hidden="true"
            width={size}
            height={size}
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.8"
            strokeLinecap="round"
            strokeLinejoin="round"
        >
            <path d={paths[name]} />
        </svg>
    );
}
