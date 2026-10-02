const { redisClient } = require("../../config/redis");

const draftKeys = (documentId) => [
    `document:${documentId}:content`,
    `document:${documentId}:draft-revision`
];

const readDraft = async (documentId) => {
    const [content, revisionValue] = await redisClient.mGet(draftKeys(documentId));
    if (content === null) return null;
    const revision = Number(revisionValue ?? 0);
    if (!Number.isSafeInteger(revision) || revision < 0) return null;
    return { content, revision };
};

const storeDraft = async (documentId, content, revision) => {
    const [contentKey, revisionKey] = draftKeys(documentId);
    await redisClient.multi().set(contentKey, content).set(revisionKey, String(revision)).exec();
};

// Never delete a newer draft that arrived while a save/restore was in progress.
const deleteDraftIfUnchanged = async (documentId, draft) => {
    if (!draft) return 0;
    return redisClient.eval(`
        local revision = redis.call("GET", KEYS[2]) or "0"
        if redis.call("GET", KEYS[1]) == ARGV[1] and revision == ARGV[2] then
            return redis.call("DEL", KEYS[1], KEYS[2])
        end
        return 0
    `, { keys: draftKeys(documentId), arguments: [draft.content, String(draft.revision)] });
};

module.exports = { draftKeys, readDraft, storeDraft, deleteDraftIfUnchanged };
