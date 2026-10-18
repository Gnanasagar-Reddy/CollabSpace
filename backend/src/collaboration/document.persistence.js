const Y = require("yjs");

const sessionFilter = (documentId, version) => ({
    _id: documentId,
    ...(version === 0
        ? { $or: [{ collaborationVersion: 0 }, { collaborationVersion: { $exists: false } }] }
        : { collaborationVersion: version })
});
const stateFilter = (state) => (state === undefined ? { yjsState: { $exists: false } } : { yjsState: state });

// Redis carries live updates. MongoDB compare-and-swap protects durable state,
// including explicit saves that do not run the extension's automatic-store hook.
const createPersistence = ({ Document, createYjsDocument, renderContent, getDocumentSession }) => {
    const readCurrent = async (documentId, version) => {
        const stored = await Document.findById(documentId).select("+yjsState").lean();
        if (!stored || (stored.collaborationVersion ?? 0) !== version) return null;
        return stored;
    };

    const loadDocument = async (documentName) => {
        const { documentId, collaborationVersion } = getDocumentSession(documentName);
        for (let attempt = 0; attempt < 10; attempt++) {
            const stored = await readCurrent(documentId, collaborationVersion);
            if (!stored)
                throw new Error("Document was restored or deleted. Reload to join the current collaboration session.");
            if (stored.yjsState) {
                const document = new Y.Doc();
                Y.applyUpdate(document, Buffer.from(stored.yjsState, "base64"));
                return document;
            }
            const seed = createYjsDocument(stored.content);
            try {
                const result = await Document.updateOne(
                    {
                        ...sessionFilter(documentId, collaborationVersion),
                        $and: [stateFilter(stored.yjsState), { content: stored.content }]
                    },
                    { $set: { yjsState: Buffer.from(Y.encodeStateAsUpdate(seed)).toString("base64") } }
                );
                // Persist one canonical seed so simultaneous first joins cannot
                // create two independent copies of the initial HTML in Yjs.
                if (result.matchedCount) return seed;
            } catch (error) {
                seed.destroy();
                throw error;
            }
            seed.destroy();
        }
        throw new Error("Document initialization is busy. Retry joining.");
    };

    const storeDocument = async (document, documentName) => {
        const { documentId, collaborationVersion } = getDocumentSession(documentName);
        for (let attempt = 0; attempt < 10; attempt++) {
            const stored = await readCurrent(documentId, collaborationVersion);
            if (!stored) return false;
            const merged = new Y.Doc();
            try {
                if (stored.yjsState) Y.applyUpdate(merged, Buffer.from(stored.yjsState, "base64"));
                Y.applyUpdate(merged, Y.encodeStateAsUpdate(document));
                const update = Y.encodeStateAsUpdate(merged);
                const result = await Document.updateOne(
                    {
                        ...sessionFilter(documentId, collaborationVersion),
                        $and: [stateFilter(stored.yjsState)]
                    },
                    { $set: { content: renderContent(merged), yjsState: Buffer.from(update).toString("base64") } }
                );
                if (result.matchedCount) {
                    // Bring this instance up to date with edits already persisted
                    // by a peer; the Redis extension forwards newly merged edits.
                    Y.applyUpdate(document, update);
                    return true;
                }
            } finally {
                merged.destroy();
            }
        }
        throw new Error("Concurrent document saves did not settle. Retry saving.");
    };
    return { loadDocument, storeDocument };
};

module.exports = { createPersistence };
