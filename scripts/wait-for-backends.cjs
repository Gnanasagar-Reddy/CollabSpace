const { spawnSync } = require("node:child_process");
const path = require("node:path");

const checkService = async (service) => {
    try {
        const response = await fetch(service.url, {
            method: service.method || "GET",
            headers: service.headers,
            signal: AbortSignal.timeout(1500)
        });
        if (!response.ok) return `HTTP ${response.status}`;
        if (service.instance !== undefined) {
            const body = await response.json();
            if (String(body.instance) !== String(service.instance)) return "Unexpected API instance";
        }
        if (service.origin && response.headers.get("access-control-allow-origin") !== service.origin) {
            return "Preflight origin is not allowed; check backend CLIENT_ORIGIN";
        }
        return null;
    } catch (error) {
        return error.cause?.code || error.message;
    }
};

const waitForServices = async (services, { timeoutMs = 90000, pollMs = 300, onProgress = console.log } = {}) => {
    const deadline = Date.now() + timeoutMs;
    let previous = "";
    while (true) {
        const results = await Promise.all(
            services.map(async (service) => ({ service, error: await checkService(service) }))
        );
        const pending = results.filter((result) => result.error);
        if (!pending.length) return;
        const summary = pending.map(({ service, error }) => `${service.name}: ${error}`).join(", ");
        if (summary !== previous) {
            onProgress(`Waiting: ${pending.map(({ service }) => service.name).join(", ")}`);
            previous = summary;
        }
        if (Date.now() >= deadline) throw new Error(`Backend startup did not become ready: ${summary}`);
        await new Promise((resolve) => setTimeout(resolve, pollMs));
    }
};

const main = async () => {
    const services = [
        ...[5001, 5002, 5003].map((port) => ({
            name: `API ${port}`,
            url: `http://127.0.0.1:${port}/health`,
            instance: port
        })),
        ...[1234, 1235, 1236].map((port) => ({ name: `Hocuspocus ${port}`, url: `http://127.0.0.1:${port}/` }))
    ];
    console.log("Waiting for all API and collaboration servers before starting Vite...");
    await waitForServices(services);
    // Earlier browser requests may have marked all upstreams unavailable during
    // MongoDB startup. Reload only after they listen, clearing that failure state.
    const reload = spawnSync(process.execPath, [path.join(__dirname, "docker.cjs"), "reload"], {
        stdio: "inherit",
        windowsHide: true
    });
    if (reload.error || reload.status !== 0) throw new Error("Docker Nginx reload failed");
    const origin = "http://localhost:5173";
    await waitForServices(
        [
            { name: "Docker Nginx health", url: "http://127.0.0.1/health" },
            ...["/api/auth/me", "/api/documents", "/api/documents/share-requests"].map((route) => ({
                name: `Nginx preflight ${route}`,
                url: `http://127.0.0.1${route}`,
                method: "OPTIONS",
                origin,
                headers: {
                    Origin: origin,
                    "Access-Control-Request-Method": "GET",
                    "Access-Control-Request-Headers": "authorization"
                }
            }))
        ],
        { timeoutMs: 15000 }
    );
    console.log("Backends ready. Frontend: http://localhost:5173");
};

if (require.main === module)
    main().catch((error) => {
        console.error(error.message);
        process.exitCode = 1;
    });
module.exports = { checkService, waitForServices };
