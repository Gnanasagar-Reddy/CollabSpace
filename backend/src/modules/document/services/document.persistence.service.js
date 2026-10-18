const Document = require("../document.model");
const DocumentVersion = require(
    "../document.version.model"
);
const ApiError = require("../../../utils/ApiError");
const { getDocumentAccess } = require("../document.access");

const { readDraft, deleteDraftIfUnchanged } = require("../document.draft");


const MAX_DOCUMENT_VERSIONS = 30;


const checkEditPermission = (
    document,
    userId,
    action = "save"
) => {

    const { canEdit } = getDocumentAccess(document, userId);

    if (!canEdit) {
        throw new ApiError(
            403,
            `You do not have permission to ${action} this document`
        );
    }
};


const createDocumentVersion = async (
    documentId,
    userId,
    content
) => Document.db.transaction(async (session) => {
    // Serialize deduplication, numbering and retention for the same document.
    const locked = await Document.updateOne(
        { _id: documentId },
        { $inc: { versionWriteRevision: 1 } },
        { session }
    );
    if (!locked.matchedCount) {
        throw new ApiError(404, "Document not found");
    }

    const latestVersion =
        await DocumentVersion
            .findOne({
                document: documentId
            })
            .sort({
                version: -1
            }).session(session);

    /*
     * Do not create duplicate versions
     * when the content has not changed.
     */

    if (
        latestVersion &&
        latestVersion.content === content
    ) {
        return latestVersion;
    }

    await Document.updateOne(
        {
            _id: documentId,
            versionSequence: {
                $exists: false
            }
        },
        {
            $set: {
                versionSequence:
                    latestVersion?.version || 0
            }
        },
        { session }
    );

    const documentWithNextVersion =
        await Document.findByIdAndUpdate(
            documentId,
            {
                $inc: {
                    versionSequence: 1
                }
            },
            {
                returnDocument: 'after',
                session
            }
        ).select("+versionSequence");

    if (!documentWithNextVersion) {
        throw new ApiError(
            404,
            "Document not found"
        );
    }

    const [version] =
        await DocumentVersion.create([{
            document: documentId,
            version:
                documentWithNextVersion
                    .versionSequence,
            content,
            createdBy: userId
        }], { session });

    /*
     * Keep only the latest 30 versions.
     */

    const versions =
        await DocumentVersion
            .find({
                document: documentId
            })
            .sort({
                version: -1
            })
            .select("_id")
            .lean().session(session);

    if (
        versions.length >
        MAX_DOCUMENT_VERSIONS
    ) {

        const versionsToDelete =
            versions.slice(
                MAX_DOCUMENT_VERSIONS
            );

        await DocumentVersion.deleteMany({
            _id: {
                $in:
                    versionsToDelete.map(
                        (item) => item._id
                    )
            }
        }, { session });
    }

    return version;
});


const saveDocumentNow = async (
    documentId,
    userId
) => {

    const document =
        await Document.findById(
            documentId
        ).select("+yjsState");

    if (!document) {
        throw new ApiError(
            404,
            "Document not found"
        );
    }

    checkEditPermission(
        document,
        userId
    );

    const draft = await readDraft(documentId);
    const redisContent = draft?.revision === (document.autosaveRevision ?? 0)
        ? draft.content : null;

    const isCrdtSave = Boolean(document.yjsState);

    if (
        redisContent === null &&
        !isCrdtSave
    ) {
        throw new ApiError(
            400,
            "No unsaved changes found"
        );
    }

    const content = isCrdtSave
        ? document.content
        : redisContent;

    /*
     * First persist the current content.
     */

    const updateData = {
        content
    };

    if (!isCrdtSave) {
        updateData.yjsState = "";
    }

    if (isCrdtSave) {
        // Hocuspocus already acknowledged persistence. Do not rewrite a snapshot
        // that might be older than another collaborator's subsequent update.
        await Document.updateOne({ _id: documentId }, { $inc: { autosaveRevision: 1 } });
    } else {
        await Document.findByIdAndUpdate(
            documentId,
            { $set: updateData, $inc: { autosaveRevision: 1 } }
        );
    }

    /*
     * Then create a version.
     */

    await createDocumentVersion(
        documentId,
        userId,
        content
    );

    /*
     * Remove the temporary Redis draft.
     */

    if (!isCrdtSave) {
        await deleteDraftIfUnchanged(documentId, draft);
    }

    return {
        message:
            "Document saved successfully"
    };
};


const restoreDocumentVersion = async (
    documentId,
    versionId,
    userId
) => {

    const document =
        await Document.findById(
            documentId
        );

    if (!document) {
        throw new ApiError(
            404,
            "Document not found"
        );
    }

    /*
     * Only owner and editor can restore.
     * Viewer/reader receives 403.
     */

    checkEditPermission(
        document,
        userId,
        "restore"
    );

    const version =
        await DocumentVersion.findOne({
            _id: versionId,
            document: documentId
        });

    if (!version) {
        throw new ApiError(
            404,
            "Version not found"
        );
    }

    const draft = await readDraft(documentId);
    // Replace current document content with the selected version.

    const restoredDocument =
        await Document.findByIdAndUpdate(
        documentId,
        {
            $set: {
                content: version.content,
                yjsState: ""
            },
            $inc: {
                collaborationVersion: 1,
                autosaveRevision: 1
            }
        },
        {
            returnDocument: 'after'
        }
    );

    // Create a NEW version so old history is never destroyed.

    const restoredVersion =
        await createDocumentVersion(
            documentId,
            userId,
            version.content
        );

    // Remove any unsaved draft.

    await deleteDraftIfUnchanged(documentId, draft);

    return {
        restoredVersion,
        collaborationVersion:
            restoredDocument.collaborationVersion
    };
};


const discardDocumentDraft = async (
    documentId,
    userId
) => {

    const document =
        await Document.findById(
            documentId
        );

    if (!document) {
        throw new ApiError(
            404,
            "Document not found"
        );
    }

    checkEditPermission(
        document,
        userId
    );

    const draft = await readDraft(documentId);
    await Document.updateOne({ _id: documentId }, { $inc: { autosaveRevision: 1 } });
    await deleteDraftIfUnchanged(documentId, draft);

    return {
        message:
            "Unsaved changes discarded"
    };
};


module.exports = {
    saveDocumentNow,
    discardDocumentDraft,
    createDocumentVersion,
    restoreDocumentVersion
};
