import * as Y from "yjs";

const toBase64 = (bytes) => {
    const chunks = [];
    for (let offset = 0; offset < bytes.length; offset += 32768) {
        chunks.push(String.fromCharCode(...bytes.subarray(offset, offset + 32768)));
    }
    return btoa(chunks.join(""));
};

export function createCollaborationSaver(provider, document, timeoutMs = 10000) {
    const pending = new Map();
    let disposed = false;
    const finish = (requestId, error) => {
        const request = pending.get(requestId);
        if (!request) return;
        clearTimeout(request.timer);
        pending.delete(requestId);
        if (error) request.reject(error);
        else request.resolve();
    };
    const rejectAll = () => {
        for (const id of pending.keys())
            finish(id, new Error("Collaboration disconnected before save was confirmed. Please reconnect and retry."));
    };
    const onStateless = ({ payload }) => {
        let response;
        try {
            response = JSON.parse(payload);
        } catch {
            return;
        }
        if (response?.type !== "document-persisted") return;
        finish(
            response.requestId,
            response.ok === true ? null : new Error(response.message || "The server could not save this document.")
        );
    };
    provider.on("stateless", onStateless);
    provider.on("close", rejectAll);
    provider.on("disconnect", rejectAll);

    const flush = () => {
        if (disposed || !provider.isAuthenticated || provider.configuration.websocketProvider.status !== "connected") {
            return Promise.reject(
                new Error("Connect to collaboration before saving. Your changes have not been confirmed.")
            );
        }
        const requestId = crypto.randomUUID();
        return new Promise((resolve, reject) => {
            const timer = setTimeout(
                () => finish(requestId, new Error("Save confirmation timed out. Please retry before leaving.")),
                timeoutMs
            );
            pending.set(requestId, { resolve, reject, timer });
            try {
                // Include the complete CRDT update, including deletes, so the
                // acknowledgement cannot race an earlier asynchronous sync message.
                provider.sendStateless(
                    JSON.stringify({
                        type: "persist-document",
                        requestId,
                        update: toBase64(Y.encodeStateAsUpdate(document))
                    })
                );
            } catch (error) {
                finish(requestId, error);
            }
        });
    };
    const destroy = () => {
        disposed = true;
        rejectAll();
        provider.off("stateless", onStateless);
        provider.off("close", rejectAll);
        provider.off("disconnect", rejectAll);
    };
    return { flush, destroy };
}
