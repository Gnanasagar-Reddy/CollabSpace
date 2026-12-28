import { useEffect, useRef } from "react";

export default function DocumentDialog({ title, message, onDismiss, onConfirm }) {
    const ref = useRef(null);
    useEffect(() => {
        const dialog = ref.current;
        dialog.showModal();
        return () => dialog.close();
    }, []);

    return (
        <dialog
            ref={ref}
            onCancel={onDismiss}
            aria-labelledby="doc-dialog-title"
            aria-describedby="doc-dialog-message"
            className="m-auto w-[calc(100%-2rem)] max-w-sm rounded-2xl border border-gray-200 bg-white p-6 shadow-2xl backdrop:bg-black/40 backdrop:backdrop-blur-sm dark:backdrop:bg-black/65"
        >
            <h2 id="doc-dialog-title" className="text-lg font-semibold text-gray-900">
                {title}
            </h2>
            <p id="doc-dialog-message" className="mt-2 text-sm leading-6 text-gray-500">
                {message}
            </p>
            <div className="mt-6 flex justify-end gap-2">
                <button
                    type="button"
                    onClick={onDismiss}
                    className="rounded-lg border border-gray-200 px-4 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100"
                >
                    {onConfirm ? "Cancel" : "OK"}
                </button>
                {onConfirm && (
                    <button
                        type="button"
                        onClick={onConfirm}
                        className="rounded-lg bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700"
                    >
                        Delete
                    </button>
                )}
            </div>
        </dialog>
    );
}
