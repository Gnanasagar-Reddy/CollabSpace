const { Redis } = require("@hocuspocus/extension-redis");

class CoordinatedRedis extends Redis {
    async onStoreDocument({ documentName }) {
        const resource = this.lockKey(documentName);
        const previous = this.locks.get(resource);
        if (previous) {
            // A failed database hook may have skipped afterStoreDocument.
            await (previous.release || previous.lock.release()).catch(() => {});
            this.locks.delete(resource);
        }
        const lock = await this.redlock.acquire([resource], this.configuration.lockTimeout, {
            retryCount: 20,
            retryDelay: 50,
            retryJitter: 25
        });
        // v3.4.0 drops the returned lock. Its afterStoreDocument hook needs this
        // entry to release it instead of blocking peer saves until TTL expiry.
        this.locks.set(resource, { lock });
    }
}

const redisConfiguration = (env = process.env) => {
    if (!env.REDIS_URL) throw new Error("REDIS_URL is required for collaboration synchronization");
    const url = new URL(env.REDIS_URL);
    if (!["redis:", "rediss:"].includes(url.protocol)) throw new Error("REDIS_URL must use redis:// or rediss://");
    const db = Number(url.pathname.slice(1) || 0);
    if (!Number.isSafeInteger(db) || db < 0) throw new Error("Invalid Redis database number");
    return {
        host: url.hostname.replace(/^\[|\]$/g, ""),
        port: Number(url.port || 6379),
        prefix: env.COLLABORATION_REDIS_PREFIX || "collabspace:collaboration",
        // Leave identifier unset: the extension generates a unique UUID per process.
        lockTimeout: 10000,
        options: {
            db,
            ...(url.username ? { username: decodeURIComponent(url.username) } : {}),
            ...(url.password ? { password: decodeURIComponent(url.password) } : {}),
            ...(url.protocol === "rediss:" ? { tls: {} } : {}),
            connectTimeout: 10000,
            maxRetriesPerRequest: 2
        }
    };
};

const createRedisExtension = () => new CoordinatedRedis(redisConfiguration());

module.exports = { createRedisExtension, redisConfiguration, CoordinatedRedis };
