import { useEffect, useRef, useState } from "react";
import api from "../../services/api";
import ThemeToggle from "../common/ThemeToggle";

export default function SettingsModal({ onClose, onPasswordChanged }) {
    const ref = useRef(null);
    const submitting = useRef(false);
    const [form, setForm] = useState({ currentPassword: "", newPassword: "", confirmPassword: "" });
    const [error, setError] = useState("");
    const [saving, setSaving] = useState(false);
    const [showPassword, setShowPassword] = useState(false);
    const closeView = () => {
        if (showPassword) {
            setForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
            setError("");
            setShowPassword(false);
        } else {
            onClose();
        }
    };
    const changePassword = async (event) => {
        event.preventDefault();
        if (submitting.current) return;
        setError("");
        if (!form.currentPassword) {
            setError("Enter your current password.");
            return;
        }
        if (form.newPassword.length < 6 || new TextEncoder().encode(form.newPassword).length > 72) {
            setError("Password must be at least 6 characters and at most 72 UTF-8 bytes.");
            return;
        }
        if (form.newPassword !== form.confirmPassword) {
            setError("New passwords do not match.");
            return;
        }
        if (form.newPassword === form.currentPassword) {
            setError("Choose a different password from your current password.");
            return;
        }
        submitting.current = true;
        setSaving(true);
        try {
            await api.patch("/auth/change-password", {
                currentPassword: form.currentPassword,
                newPassword: form.newPassword
            });
            setForm({ currentPassword: "", newPassword: "", confirmPassword: "" });
            await onPasswordChanged();
        } catch (err) {
            setError(err.response?.data?.message || "Unable to change your password. Please try again.");
        } finally {
            submitting.current = false;
            setSaving(false);
        }
    };
    useEffect(() => {
        const dialog = ref.current;
        dialog.showModal();
        return () => dialog.close();
    }, []);
    useEffect(() => {
        ref.current?.querySelector(showPassword ? "#currentPassword" : "#change-password-option")?.focus();
    }, [showPassword]);
    return (
        <dialog
            ref={ref}
            onCancel={(event) => {
                event.preventDefault();
                if (!saving) closeView();
            }}
            onClick={(event) => {
                if (!saving && event.target === event.currentTarget) closeView();
            }}
            aria-labelledby={showPassword ? "change-password-title" : "settings-title"}
            className="m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-md overflow-y-auto rounded-2xl bg-white p-6 text-gray-900 shadow-2xl ring-1 ring-black/5 backdrop:bg-gray-950/40 backdrop:backdrop-blur-sm dark:bg-gray-900 dark:text-white dark:ring-white/10"
        >
            {!showPassword && (
                <>
                    <h2 id="settings-title" className="text-xl font-semibold tracking-tight">
                        Settings
                    </h2>
                    <div className="settings-options mt-5 overflow-hidden rounded-xl bg-gray-50 divide-y divide-gray-200/60 dark:bg-gray-950/50 dark:divide-gray-800">
                        <div className="flex min-h-16 w-full items-center justify-between gap-4 px-4 py-3 transition-colors hover:bg-gray-100 dark:hover:bg-gray-800/70">
                            <span className="flex items-center gap-3 text-sm font-medium">
                                <svg
                                    aria-hidden="true"
                                    className="h-5 w-5 text-gray-400 dark:text-gray-500"
                                    viewBox="0 0 24 24"
                                    fill="none"
                                    stroke="currentColor"
                                    strokeWidth="1.7"
                                    strokeLinecap="round"
                                >
                                    <circle cx="12" cy="12" r="4" />
                                    <path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.4 1.4m11.2 11.2L19 19M5 19l1.4-1.4M17.6 6.4 19 5" />
                                </svg>
                                Appearance
                            </span>
                            <ThemeToggle />
                        </div>
                        <button
                            id="change-password-option"
                            type="button"
                            onClick={() => setShowPassword(true)}
                            className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left text-sm font-medium transition-colors hover:bg-gray-100 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-indigo-500 dark:hover:bg-gray-800/70"
                        >
                            <svg
                                aria-hidden="true"
                                className="h-5 w-5 text-gray-400 dark:text-gray-500"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="1.7"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                            >
                                <rect x="5" y="10" width="14" height="11" rx="2" />
                                <path d="M8 10V7a4 4 0 0 1 8 0v3m-4 5v2" />
                            </svg>
                            Change password
                        </button>
                    </div>
                </>
            )}
            {showPassword && (
                <form onSubmit={changePassword}>
                    <h2 id="change-password-title" className="text-xl font-semibold">
                        Change password
                    </h2>
                    <p id="password-help" className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                        Use 6 or more characters (maximum 72 UTF-8 bytes). After saving, sign in again with your new
                        password.
                    </p>
                    <fieldset disabled={saving} className="mt-4 space-y-3">
                        {[
                            ["currentPassword", "Current password", "current-password"],
                            ["newPassword", "New password", "new-password"],
                            ["confirmPassword", "Confirm new password", "new-password"]
                        ].map(([field, label, autoComplete]) => (
                            <div key={field}>
                                <label htmlFor={field} className="mb-1 block text-sm font-medium">
                                    {label}
                                </label>
                                <input
                                    id={field}
                                    name={field}
                                    type="password"
                                    autoComplete={autoComplete}
                                    required
                                    minLength={field === "currentPassword" ? undefined : 6}
                                    aria-describedby="password-help"
                                    value={form[field]}
                                    onChange={(event) => setForm({ ...form, [field]: event.target.value })}
                                    className="w-full rounded-lg border border-gray-300 bg-transparent px-3 py-2 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20 dark:border-gray-600"
                                />
                            </div>
                        ))}
                        {error && (
                            <p role="alert" className="text-sm text-red-600 dark:text-red-400">
                                {error}
                            </p>
                        )}
                        <button
                            type="submit"
                            className="rounded-lg primary-action bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-60"
                        >
                            {saving ? "Saving..." : "Update password"}
                        </button>
                    </fieldset>
                </form>
            )}
            <div className="mt-5 flex justify-end border-t border-gray-100 pt-4 dark:border-gray-800">
                <button
                    type="button"
                    disabled={saving}
                    onClick={closeView}
                    className="rounded-lg bg-gray-100 px-4 py-2 text-sm font-medium text-gray-700 transition-colors hover:bg-gray-200 focus-visible:outline-2 focus-visible:outline-indigo-500 disabled:opacity-60 dark:bg-gray-800 dark:text-gray-200 dark:hover:bg-gray-700"
                >
                    {showPassword ? "Back to Settings" : "Close"}
                </button>
            </div>
        </dialog>
    );
}
