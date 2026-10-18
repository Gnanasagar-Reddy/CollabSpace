const logger = require("../utils/logger");
const { Server } = require("socket.io");
const { createAdapter } = require("@socket.io/redis-adapter");
const { socketPublisher, socketSubscriber } = require("../config/redis");
const Document = require("../modules/document/document.model");
const { getDocumentAccess } = require("../modules/document/document.access");
const socketAuth = require("./socket.middleware");
const {
    addUserToDocument,
    removeUserFromDocument,
    getUsersByIds
} = require("../services/presence.service");

let ioInstance;

const initializeSocket = (server) => {

    const io = new Server(server, {
        cors: {
            origin: "*"
        }
    });

    ioInstance = io;

    io.adapter(
        createAdapter(
            socketPublisher,
            socketSubscriber
        )
    );

    io.use(socketAuth);

    io.on("connection", (socket) => {

        logger.debug("Socket connected:", socket.id);
        logger.debug("User:", socket.user);

        socket.data.userId = socket.user.toString();

        const getConnectedUsers = async (documentId) => {
            const connectedSockets =
                await io.in(
                    `document_${documentId}`
                ).fetchSockets();

            const userIds = [
                ...new Set(
                    connectedSockets
                        .map(
                            (connectedSocket) =>
                                connectedSocket.data.userId
                        )
                        .filter(Boolean)
                )
            ];

            return getUsersByIds(userIds);
        };

        socket.on("join-document", async (documentId) => {

            try {

                const document =
                    await Document.findById(documentId);

                if (!document) {
                    return socket.emit(
                        "error",
                        "Document not found"
                    );
                }

                const { hasAccess } = getDocumentAccess(document, socket.user);

                if (!hasAccess) {
                    return socket.emit(
                        "error",
                        "Access denied"
                    );
                }

                const room =
                    `document_${documentId}`;

                socket.join(room);

                socket.currentDocument = documentId;
                await addUserToDocument(
                    documentId,
                    socket.user,
                    socket.id
                );


                const users =
                    await getConnectedUsers(documentId);


                io.to(room).emit(
                    "presence-update",
                    {
                        users
                    }
                );

                logger.debug(
                    `${socket.user} joined ${room}`
                );

            } catch (error) {

                logger.error("Socket join failed", error);

            }

        });

        socket.on("disconnect", async () => {

            logger.debug(
                "Socket disconnected:",
                socket.id
            );


            if (socket.currentDocument) {

                await removeUserFromDocument(
                    socket.currentDocument,
                    socket.id
                );


                const users =
                    await getConnectedUsers(
                        socket.currentDocument
                    );


                io.to(
                    `document_${socket.currentDocument}`
                ).emit(
                    "presence-update",
                    {
                        users
                    }
                );

            }

        });

    });

    return io;
};

module.exports = initializeSocket;
module.exports.getIo = () => ioInstance;
