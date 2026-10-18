const { scrypt, randomBytes, timingSafeEqual } = require("node:crypto");
const { promisify } = require("node:util");
const bcrypt = require("bcrypt");

const derive = promisify(scrypt);
const options = { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };
const PREFIX = "scrypt$32768$8$3$";

async function hashPassword(password) {
    const salt = randomBytes(16).toString("hex");
    const key = await derive(password, salt, 64, options);
    return `${PREFIX}${salt}$${key.toString("hex")}`;
}

function isLegacyHash(hash) {
    return typeof hash === "string" && /^\$2[ab]\$\d{2}\$[./A-Za-z0-9]{53}$/.test(hash);
}

async function verifyPassword(password, hash) {
    if (isLegacyHash(hash)) return bcrypt.compare(password, hash);
    if (typeof hash !== "string" || !hash.startsWith(PREFIX)) return false;
    const [salt, encoded] = hash.slice(PREFIX.length).split("$");
    if (
        !/^[a-f0-9]{32}$/.test(salt || "") ||
        !/^[a-f0-9]{128}$/.test(encoded || "") ||
        hash !== `${PREFIX}${salt}$${encoded}`
    )
        return false;
    const key = await derive(password, salt, 64, options);
    return timingSafeEqual(key, Buffer.from(encoded, "hex"));
}

module.exports = { hashPassword, verifyPassword, isLegacyHash };
