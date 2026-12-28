const file = "M6 2.5h8l5.5 5.6V20A1.5 1.5 0 0 1 18 21.5H6A1.5 1.5 0 0 1 4.5 20V4A1.5 1.5 0 0 1 6 2.5ZM14 3v5.5h5";
const paths = {
    all: "M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2ZM3 9h18M9 9v12",
    owned: file,
    fileText: file + " M8 13h8m-8 4h6",
    shared: "M15.5 21v-2A4 4 0 0 0 11.5 15h-6a4 4 0 0 0-4 4v2M12.5 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0Zm4-3.8a4 4 0 0 1 0 7.6M22 21v-2a4 4 0 0 0-3.2-3.9",
    recent: "M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0ZM12 6v6l4 2.5",
    starred: "m12 2 3.1 6.4L22 9.5l-5 4.9 1.2 7-6.2-3.3-6.2 3.3 1.2-7-5-4.9 6.9-1.1Z",
    settings:
        "M10 2h4l.6 2.6 2.3 1.3 2.5-.7 2 3.5-1.9 1.9v2.8l1.9 1.9-2 3.5-2.5-.7-2.3 1.3L14 22h-4l-.6-2.6-2.3-1.3-2.5.7-2-3.5 1.9-1.9v-2.8L2.6 8.7l2-3.5 2.5.7 2.3-1.3ZM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 0 1 7 0Z"
};

export default function WorkspaceIcon({ name, size = 16, children }) {
    return (
        <>
            <span className="dark:hidden">{children}</span>
            <svg
                aria-hidden="true"
                className="hidden shrink-0 dark:block"
                width={size}
                height={size}
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.65"
                strokeLinecap="round"
                strokeLinejoin="round"
            >
                <path d={paths[name]} />
            </svg>
        </>
    );
}
