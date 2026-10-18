const fs = require("node:fs");
const path = require("node:path");
const { spawnSync, spawn } = require("node:child_process");

const root = path.resolve(__dirname, "..");
const nginxName = "collabspace-nginx";
const redisName = "collabspace-redis";
const config = path.join(root, "nginx/nginx.conf");
const action = process.argv[2] || "up";
const run = (args, capture = false) => {
    const result = spawnSync("docker", args, {
        cwd: root,
        windowsHide: true,
        encoding: "utf8",
        stdio: capture ? "pipe" : "inherit"
    });
    if (result.error || result.status !== 0) {
        if (capture && result.stderr) console.error(result.stderr.trim());
        throw new Error(`Docker command failed: docker ${args.join(" ")}`);
    }
    return result.stdout?.trim();
};
const inspect = (name) => {
    const result = spawnSync("docker", ["inspect", name], { windowsHide: true, encoding: "utf8" });
    return result.status === 0 ? JSON.parse(result.stdout)[0] : null;
};
const synchronizeConfig = () => {
    const container = inspect(nginxName);
    const mount = container?.Mounts.find((item) => item.Destination === "/etc/nginx/nginx.conf");
    if (!mount || mount.Type !== "bind")
        throw new Error("Nginx must bind-mount its configuration at /etc/nginx/nginx.conf");
    // Reuse the configuration mount of an existing container. This also supports
    // older installations whose configuration lives outside the project.
    if (path.resolve(mount.Source) !== path.resolve(config)) fs.copyFileSync(config, mount.Source);
};

try {
    run(["info", "--format", "{{.ServerVersion}}"], true);
    if (action === "up") {
        if (!inspect(redisName))
            run([
                "create",
                "--name",
                redisName,
                "--publish",
                "127.0.0.1:6379:6379",
                "--mount",
                "type=volume,source=collabspace-redis-data,target=/data",
                "redis:latest",
                "redis-server",
                "--appendonly",
                "yes"
            ]);
        if (!inspect(nginxName))
            run([
                "create",
                "--name",
                nginxName,
                "--publish",
                "127.0.0.1:80:80",
                "--mount",
                `type=bind,source=${config},target=/etc/nginx/nginx.conf,readonly`,
                "nginx:latest"
            ]);
        synchronizeConfig();
        run(["start", redisName], true);
        // Starting Node services only after Redis responds avoids startup races.
        const deadline = Date.now() + 15000;
        while (true) {
            const result = spawnSync("docker", ["exec", redisName, "redis-cli", "ping"], {
                windowsHide: true,
                encoding: "utf8"
            });
            if (result.status === 0 && result.stdout.trim() === "PONG") break;
            if (Date.now() > deadline) throw new Error("Docker Redis did not become ready on port 6379");
            Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, 200);
        }
        run(["start", nginxName], true);
        run(["exec", nginxName, "nginx", "-t"], true);
        run(["exec", nginxName, "nginx", "-s", "reload"], true);
        console.log("Docker ready: Nginx :80 | Redis :6379");
    } else if (action === "test" || action === "reload") {
        synchronizeConfig();
        run(["exec", nginxName, "nginx", "-t"], true);
        if (action === "reload") run(["exec", nginxName, "nginx", "-s", "reload"], true);
        console.log(action === "reload" ? "Nginx configuration reloaded" : "Nginx configuration valid");
    } else if (action === "stop") {
        run(["stop", nginxName, redisName]);
    } else if (action === "proxy-stop") {
        run(["stop", nginxName]);
    } else if (action === "status") {
        run(["ps", "-a", "--filter", "name=collabspace-", "--format", "table {{.Names}}\t{{.Status}}\t{{.Ports}}"]);
    } else if (action === "logs") {
        const since = new Date(Date.now() - 5000).toISOString();
        const child = spawn("docker", ["logs", "--follow", "--since", since, nginxName], {
            stdio: "inherit",
            windowsHide: true
        });
        child.on("exit", (code) => {
            process.exitCode = code ?? 1;
        });
        for (const signal of ["SIGINT", "SIGTERM"]) process.on(signal, () => child.kill(signal));
    } else throw new Error("Unknown Docker action");
} catch (error) {
    console.error(error.message);
    console.error("Start Docker Desktop, then retry. Existing containers and Redis data are preserved.");
    process.exitCode = 1;
}
