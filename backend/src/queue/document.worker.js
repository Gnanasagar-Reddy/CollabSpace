const { Worker } = require("bullmq");

const Document = require(
    "../modules/document/document.model"
);

const { readDraft, deleteDraftIfUnchanged } = require("../modules/document/document.draft");
const {
    addDocumentSaveJob
} = require("./document.queue");

const worker =
    new Worker(
        "document-save",
        async (job) => {

            const { documentId } = job.data;

            const draft = await readDraft(documentId);
            if (!draft) {
                return;
            }

            const result = await Document.updateOne(
                {
                    _id: documentId,
                    $and: [
                        draft.revision === 0
                            ? { $or: [{ autosaveRevision: 0 }, { autosaveRevision: { $exists: false } }] }
                            : { autosaveRevision: draft.revision },
                        { $or: [{ yjsState: "" }, { yjsState: { $exists: false } }] }
                    ]
                },
                {
                    $set: { content: draft.content, yjsState: "" }
                }
            );

            const deleted = await deleteDraftIfUnchanged(
                documentId,
                draft
            );

            if (!deleted && await readDraft(documentId)) {
                await addDocumentSaveJob(documentId);
            }

            if (result.matchedCount) console.log(
                "Document saved:",
                documentId
            );
        },
        {
            connection: {
                url: process.env.REDIS_URL
            }
        }
    );


worker.on(
    "failed",
    (job, error) => {
        console.log(
            "Job failed:",
            error
        );
    }
);


module.exports = worker;
