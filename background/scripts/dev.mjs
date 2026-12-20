import { spawn, spawnSync } from "node:child_process";
import { readdirSync, statSync } from "node:fs";
import { resolve } from "node:path";

const tsc = resolve("node_modules/typescript/bin/tsc");
const entry = resolve("dist/src/main.js");

const firstBuild = spawnSync(process.execPath, [tsc, "-p", "tsconfig.json"], {
  stdio: "inherit",
});

if (firstBuild.error) throw firstBuild.error;
if (firstBuild.status !== 0) process.exit(firstBuild.status ?? 1);

const compiler = spawn(process.execPath, [tsc, "--watch", "-p", "tsconfig.json"], {
  stdio: "inherit",
});
let stopping = false;
let restarting = false;
let restartTimer;
let server;

const startServer = () => {
  server = spawn(process.execPath, ["--env-file-if-exists=.env", entry], {
    stdio: "inherit",
  });
  server.on("error", (error) => { console.error(error); stop(1); });
  server.on("exit", (code) => {
    if (stopping) return;
    if (restarting) {
      restarting = false;
      startServer();
    } else {
      stop(code || 1);
    }
  });
};

const outputDirectory = resolve("dist/src");
const outputFingerprint = () => readdirSync(outputDirectory, { recursive: true, withFileTypes: true })
  .filter((file) => file.isFile() && file.name.endsWith(".js"))
  .map((file) => {
    const path = resolve(file.parentPath, file.name);
    const details = statSync(path);
    return `${path}:${details.mtimeMs}:${details.size}`;
  })
  .sort()
  .join("|");

let lastOutput = outputFingerprint();
const poll = setInterval(() => {
  const nextOutput = outputFingerprint();
  if (nextOutput === lastOutput) return;
  lastOutput = nextOutput;
  clearTimeout(restartTimer);
  restartTimer = setTimeout(() => {
    if (stopping || restarting) return;
    restarting = true;
    server.kill();
  }, 200);
}, 500);

const stop = (code) => {
  if (stopping) return;
  stopping = true;
  clearTimeout(restartTimer);
  clearInterval(poll);
  compiler.kill();
  server?.kill();
  process.exitCode = code;
};

process.on("SIGINT", () => stop(130));
process.on("SIGTERM", () => stop(143));
compiler.on("error", (error) => { console.error(error); stop(1); });
compiler.on("exit", (code) => { if (!stopping) stop(code || 1); });
startServer();
