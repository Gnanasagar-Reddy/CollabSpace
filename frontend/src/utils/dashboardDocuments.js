const DAY_IN_MS = 24 * 60 * 60 * 1000;

export function isRecentlyUpdated(document, now) {
    const age = now - new Date(document.updatedAt).getTime();
    return age >= 0 && age < DAY_IN_MS;
}

export function filterDocuments(documents, { view, query, starredIds, now }) {
    const search = query.trim().toLowerCase();
    return documents.filter((document) => {
        if (search && !document.title?.toLowerCase().includes(search)) return false;
        if (view === "starred") return starredIds.includes(document._id);
        if (view === "recent") return isRecentlyUpdated(document, now);
        if (view === "owned" || view === "shared") return document.accessType === view;
        return true;
    });
}
