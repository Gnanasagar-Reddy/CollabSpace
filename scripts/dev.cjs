const net = require("node:net");
const { spawn } = require("node:child_process");

const occupiedOnHost = (port, host) =>
    new Promise((resolve, reject) => {
        const server = net.createServer();
        server.once("error", (error) => {
            if (error.code === "EADDRINUSE") resolve(true);
            else if (error.code === "EAFNOSUPPORT") resolve(false);
            else reject(error);
        });
        server.listen({ port, host, exclusive: true }, () => server.close(() => resolve(false)));
    });
const busyPorts = async (ports) => {
    const results = await Promise.all(
        ports.map(async (port) =>
            (await occupiedOnHost(port, "0.0.0.0")) || (await occupiedOnHost(port, "::")) ? port : null
        )
    );
    return results.filter((port) => port !== null);
};

const main = async () => {
    const occupied = await busyPorts([5001, 5002, 5003, 1234, 1235, 1236, 5173]);
    if (occupied.length) {
        throw new Error(
            `Cannot start another development stack: ports ${occupied.join(", ")} are already in use. Stop the existing CollabSpace terminal with Ctrl+C, then run npm run dev once.`
        );
    }
    if (!process.env.npm_execpath) throw new Error("Start this launcher using npm run dev");
    const child = spawn(process.execPath, [process.env.npm_execpath, "--silent", "run", "dev:services"], {
        cwd: require("node:path").resolve(__dirname, ".."),
        stdio: "inherit"
    });
    child.on("error", (error) => {
        console.error(error.message);
        process.exitCode = 1;
    });
    child.on("exit", (code) => {
        process.exitCode = code ?? 1;
    });
    for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
};
if (require.main === module)
    main().catch((error) => {
        console.error(error.message);
        process.exitCode = 1;
    });
module.exports = { busyPorts };
