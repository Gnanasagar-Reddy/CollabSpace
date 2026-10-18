const { spawn } = require("node:child_process");
const path = require("node:path");

const [service, port] = process.argv.slice(2);
if (!["api", "collaboration"].includes(service) || !/^\d+$/.test(port || "")) {
    throw new Error("Usage: node scripts/dev-service.cjs api|collaboration PORT");
}
const env = { ...process.env, TRUST_PROXY: "true" };
if (service === "api") Object.assign(env, { PORT: port, HOST: "0.0.0.0" });
else
    Object.assign(env, {
        COLLABORATION_PORT: port,
        COLLABORATION_HOST: "0.0.0.0",
        COLLABORATION_INSTANCE_NAME: `collaboration-${port}`
    });
const child = spawn(
    process.execPath,
    ["--watch", "--watch-preserve-output", service === "api" ? "src/server.js" : "src/collaboration/start.js"],
    {
        cwd: path.resolve(__dirname, "../backend"),
        env,
        stdio: "inherit"
    }
);
child.on("exit", (code) => {
    process.exitCode = code ?? 1;
});
for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
