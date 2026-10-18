require("dotenv").config({ quiet: true });
const logger = require("../utils/logger");
const mongoose = require("mongoose");

const connectDB = require("../config/db");

const collaborationServer = require("./collaboration.server");

const start = async () => {
    await connectDB();

    // Do not accept clients until both Redis Pub/Sub connections are ready.
    const redis = collaborationServer.configuration.extensions[0];
    const ready = (client) =>
        client.status === "ready"
            ? Promise.resolve()
            : new Promise((resolve, reject) => {
                  const cleanup = () => {
                      client.off("ready", onReady);
                      client.off("error", onError);
                  };
                  const onReady = () => {
                      cleanup();
                      resolve();
                  };
                  const onError = (error) => {
                      cleanup();
                      reject(error);
                  };
                  client.once("ready", onReady);
                  client.once("error", onError);
              });
    await Promise.all([ready(redis.pub), ready(redis.sub)]);
    await collaborationServer.listen();
    logger.info(`Ready on :${process.env.COLLABORATION_PORT || 1234} (Redis sync)`);
};

let shuttingDown = false;
const shutdown = async () => {
    if (shuttingDown) return;
    shuttingDown = true;
    try {
        await collaborationServer.destroy();
        await mongoose.connection.close();
    } catch (error) {
        logger.error("Collaboration shutdown failed", error);
        process.exitCode = 1;
    }
};
process.on("SIGINT", shutdown);
process.on("SIGTERM", shutdown);
start().catch(async (error) => {
    logger.error("Collaboration startup failed", error);
    process.exitCode = 1;
    await shutdown();
});
