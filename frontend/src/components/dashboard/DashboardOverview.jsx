import WorkspaceIcon from "./WorkspaceIcon";
import { getGreeting } from "../../utils/greeting";

export default function DashboardOverview({
    userName,
    searchQuery,
    onSearchChange,
    documentView,
    totalDocuments,
    sharedDocuments,
    recentlyUpdated
}) {
    const statistics = [
        {
            label: "Total documents",
            count: totalDocuments,
            description: "Documents in your workspace",
            symbol: "owned",
            icon: "\u{1F4C4}",
            color: "bg-indigo-50 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-400"
        },
        {
            label: "Shared with me",
            count: sharedDocuments,
            description: "Documents with collaborators",
            symbol: "shared",
            icon: "\u{1F465}",
            color: "bg-emerald-50 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-400"
        },
        {
            label: "Recently updated",
            count: recentlyUpdated,
            description: "Updated in the last 24 hours",
            symbol: "recent",
            icon: "\u25F7",
            color: "bg-amber-50 text-amber-600 dark:bg-amber-950 dark:text-amber-400"
        }
    ];
    return (
        <>
            {/* PAGE HEADER */}
            <section className="mb-8">
                <div>
                    <div className="flex items-center gap-2">
                        <span className="h-1.5 w-1.5 rounded-full bg-indigo-600" />

                        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-indigo-600 dark:text-indigo-400">
                            Your workspace
                        </p>
                    </div>

                    <h1 className="mt-2 text-3xl font-bold tracking-[-0.035em] text-gray-950 dark:text-white sm:text-4xl">
                        {getGreeting()},
                        <span className="greeting-name ml-2 text-indigo-600 dark:text-indigo-400">{userName}</span>
                    </h1>

                    <p className="mt-3 max-w-xl text-[15px] leading-6 text-gray-500 dark:text-gray-400 sm:text-base">
                        Create, manage and collaborate on your documents from one place.
                    </p>
                </div>

                {/* SEARCH */}

                <div className="mt-6 flex min-w-0">
                    <div className="relative min-w-0 flex-1 sm:max-w-2xl">
                        <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-gray-400 dark:text-gray-500">
                            <svg
                                className="h-5 w-5"
                                viewBox="0 0 24 24"
                                fill="none"
                                stroke="currentColor"
                                strokeWidth="2"
                            >
                                <circle cx="11" cy="11" r="7" />

                                <path d="m20 20-4-4" />
                            </svg>
                        </span>

                        <input
                            id="document-search"
                            name="document-search"
                            type="text"
                            value={searchQuery}
                            onChange={(event) => onSearchChange(event.target.value)}
                            placeholder={
                                documentView === "owned"
                                    ? "Search your documents..."
                                    : documentView === "shared"
                                      ? "Search shared documents..."
                                      : "Search documents..."
                            }
                            className="h-11 w-full rounded-xl border border-gray-200 bg-white pl-10 pr-4 text-sm text-gray-900 shadow-sm outline-none transition placeholder:text-gray-400 focus:border-indigo-400 focus:ring-4 focus:ring-indigo-50 dark:border-gray-800 dark:bg-gray-900 dark:text-white dark:placeholder:text-gray-500 dark:focus:border-indigo-500 dark:focus:ring-indigo-950"
                        />
                    </div>
                </div>
            </section>
            <section className="mb-8 grid grid-cols-1 gap-4 sm:grid-cols-3" aria-label="Workspace statistics">
                {statistics.map(({ label, count, description, symbol, icon, color }) => (
                    <div
                        key={label}
                        className="stat-card rounded-2xl border border-gray-200 bg-white p-5 shadow-sm transition hover:shadow-md dark:border-gray-800 dark:bg-gray-900"
                    >
                        <div className="flex items-start justify-between">
                            <div>
                                <p className="text-sm font-medium text-gray-500 dark:text-gray-400">{label}</p>
                                <p className="mt-2 text-3xl font-bold tracking-tight text-gray-900 dark:text-white">
                                    {count}
                                </p>
                            </div>
                            <div
                                aria-hidden="true"
                                data-stat={symbol}
                                className={"flex h-10 w-10 items-center justify-center rounded-xl " + color}
                            >
                                <WorkspaceIcon name={symbol} size={20}>
                                    {icon}
                                </WorkspaceIcon>
                            </div>
                        </div>
                        <p className="mt-3 text-xs text-gray-400 dark:text-gray-500">{description}</p>
                    </div>
                ))}
            </section>
        </>
    );
}
