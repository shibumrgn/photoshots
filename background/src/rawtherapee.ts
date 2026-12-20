import { createHash } from "node:crypto";
import { spawn } from "node:child_process";
import { createWriteStream } from "node:fs";
import { access, chmod, mkdir, readdir, rename, rm, stat } from "node:fs/promises";
import { platform, arch } from "node:os";
import { join, resolve } from "node:path";
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import { config } from "./config";

const VERSION = "5.13";
const GITHUB = `https://github.com/RawTherapee/RawTherapee/releases/download/${VERSION}`;
const MAC_ZIP = "https://rawtherapee.com/shared/builds/mac/RawTherapee_MacOS_26.0_Universal_5.13.zip";

type Asset = { url: string; sha256: string; fileName: string };

export const assetFor = (os: NodeJS.Platform, cpu: string): Asset => {
  if (os === "linux" && cpu === "x64") return {
    fileName: "RawTherapee_5.13_x86_64_release.AppImage",
    url: `${GITHUB}/RawTherapee_5.13_x86_64_release.AppImage`,
    sha256: "746a3509a234804c3a5f66649006ac29ac67f193a8559d2297357949a890b097",
  };
  if (os === "linux" && cpu === "arm64") return {
    fileName: "RawTherapee_5.13_arm64_release.AppImage",
    url: `${GITHUB}/RawTherapee_5.13_arm64_release.AppImage`,
    sha256: "9e424633272a49bb47afe4bf065604858acf9de77c4d80e0f6557024492e2b55",
  };
  if (os === "darwin" && (cpu === "x64" || cpu === "arm64")) return {
    fileName: "RawTherapee_MacOS_26.0_Universal_5.13.zip",
    url: MAC_ZIP,
    sha256: "795a32a688afa5b127dfd768c25c77649859ababa206352e865f6587c66c45a7",
  };
  if (os === "win32" && cpu === "x64") return {
    fileName: "RawTherapee_5.13_win64_x86_64_release.exe",
    url: `${GITHUB}/RawTherapee_5.13_win64_x86_64_release.exe`,
    sha256: "d27df7ebde717c5efa114338a4b1cf1c426a439e5a1a92e142e87868cbe45383",
  };
  if (os === "win32" && cpu === "arm64") return {
    fileName: "RawTherapee_5.13_win64_arm64_release.exe",
    url: `${GITHUB}/RawTherapee_5.13_win64_arm64_release.exe`,
    sha256: "967fc854266a1ab3629e2c23ddbfcd193cb71d996ffe16fe2a542d3610701cd2",
  };
  throw new Error(`RawTherapee ${VERSION} has no supported build for ${os}/${cpu}`);
};

const run = (binary: string, args: string[], options: { cwd?: string; timeoutMs?: number } = {}) =>
  new Promise<string>((resolvePromise, reject) => {
    const child = spawn(binary, args, { cwd: options.cwd, stdio: ["ignore", "pipe", "pipe"], shell: false });
    let output = "";
    const append = (chunk: Buffer) => { output = (output + chunk.toString()).slice(-4000); };
    child.stdout.on("data", append);
    child.stderr.on("data", append);
    const timer = setTimeout(() => child.kill("SIGKILL"), options.timeoutMs ?? 300_000);
    child.on("error", (error) => { clearTimeout(timer); reject(error); });
    child.on("close", (code) => {
      clearTimeout(timer);
      if (code === 0) resolvePromise(output);
      else reject(new Error(`${binary} exited with ${code}: ${output}`));
    });
  });

const digest = async (file: string): Promise<string> => {
  const hash = createHash("sha256");
  const input = (await import("node:fs")).createReadStream(file);
  for await (const chunk of input) hash.update(chunk);
  return hash.digest("hex");
};

const download = async (asset: Asset, directory: string): Promise<string> => {
  await mkdir(directory, { recursive: true, mode: 0o700 });
  const destination = join(directory, asset.fileName);
  try {
    if ((await digest(destination)) === asset.sha256) return destination;
  } catch { /* Missing or incomplete cached file. */ }
  const pending = `${destination}.${process.pid}.part`;
  const response = await fetch(asset.url, { signal: AbortSignal.timeout(180_000) });
  if (!response.ok || !response.body) throw new Error(`RawTherapee download failed: HTTP ${response.status}`);
  const contentLength = Number(response.headers.get("content-length"));
  if (contentLength > 300_000_000) throw new Error("RawTherapee download exceeds size limit");
  try {
    await pipeline(Readable.fromWeb(response.body as never), createWriteStream(pending, { mode: 0o600 }));
    if ((await stat(pending)).size > 300_000_000 || (await digest(pending)) !== asset.sha256) {
      throw new Error("RawTherapee download checksum mismatch");
    }
    await rename(pending, destination);
  } finally {
    await rm(pending, { force: true });
  }
  return destination;
};

const findFile = async (directory: string, name: string, depth = 4): Promise<string | null> => {
  if (depth < 0) return null;
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.name.toLowerCase() === name.toLowerCase()) return path;
    if (entry.isDirectory()) {
      const nested = await findFile(path, name, depth - 1);
      if (nested) return nested;
    }
  }
  return null;
};

const installLinux = async (asset: Asset, cache: string): Promise<string> => {
  const target = join(cache, VERSION, `${arch()}-linux`);
  const cli = join(target, "squashfs-root", "usr", "bin", "rawtherapee-cli");
  try { await access(cli); return cli; } catch { /* Extract below. */ }
  const archive = await download(asset, target);
  await chmod(archive, 0o700);
  await run(archive, ["--appimage-extract"], { cwd: target, timeoutMs: 180_000 });
  await access(cli);
  return cli;
};

const installMac = async (asset: Asset, cache: string): Promise<string> => {
  const app = "/Applications/RawTherapee.app";
  const cli = join(app, "Contents", "MacOS", "rawtherapee-cli");
  try {
    const plist = join(app, "Contents", "Info.plist");
    const version = await run("/usr/libexec/PlistBuddy", ["-c", "Print CFBundleShortVersionString", plist]);
    if (version.trim() === VERSION) { await access(cli); return cli; }
  } catch { /* Install below. */ }
  const target = join(cache, VERSION, "macos");
  const archive = await download(asset, target);
  await run("unzip", ["-o", archive, "-d", target], { timeoutMs: 180_000 });
  const dmg = await findFile(target, "RawTherapee_macOS_26.0_Universal_5.13.dmg", 2);
  if (!dmg) throw new Error("RawTherapee macOS package contains no DMG");
  const mount = join(target, "mounted");
  await mkdir(mount, { recursive: true });
  await run("hdiutil", ["attach", "-nobrowse", "-readonly", "-mountpoint", mount, dmg]);
  try {
    const source = await findFile(mount, "RawTherapee.app", 2);
    if (!source) throw new Error("RawTherapee app is missing from DMG");
    await run("ditto", [source, app], { timeoutMs: 180_000 });
  } finally {
    await run("hdiutil", ["detach", mount]).catch(console.error);
  }
  await access(cli);
  return cli;
};

const installWindows = async (asset: Asset, cache: string): Promise<string> => {
  const target = join(cache, VERSION, `${arch()}-windows`);
  const installed = join(target, "installed");
  try {
    const cached = await findFile(installed, "rawtherapee-cli.exe", 4);
    if (cached) return cached;
  } catch { /* Install below. */ }
  const installer = await download(asset, target);
  await run(installer, ["/SP-", "/VERYSILENT", "/SUPPRESSMSGBOXES", "/NORESTART", `/DIR=${installed}`], { timeoutMs: 300_000 });
  const cli = await findFile(installed, "rawtherapee-cli.exe", 4);
  if (!cli) throw new Error("RawTherapee installer did not provide rawtherapee-cli.exe");
  return cli;
};

let cliPromise: Promise<string> | undefined;

export const ensureRawTherapee = (): Promise<string> => {
  cliPromise ??= (async () => {
    let cli: string;
    if (config.rawtherapeeCli) {
      await access(config.rawtherapeeCli);
      cli = config.rawtherapeeCli;
    } else {
      const os = platform();
      const asset = assetFor(os, arch());
      const cache = resolve(config.rawtherapeeCache);
      if (os === "linux") cli = await installLinux(asset, cache);
      else if (os === "darwin") cli = await installMac(asset, cache);
      else cli = await installWindows(asset, cache);
    }
    await run(cli, [], { timeoutMs: 30_000 });
    return cli;
  })();
  return cliPromise;
};

export const renderJpeg = async (input: string, output: string, profile: string) => {
  const cli = await ensureRawTherapee();
  await run(cli, ["-o", output, "-p", profile, "-j92", "-Y", "-c", input], { timeoutMs: 300_000 });
};
