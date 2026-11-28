"use strict";

const { execFile } = require("node:child_process");
const { createHash } = require("node:crypto");
const {
  createReadStream,
  createWriteStream,
  promises: fs,
} = require("node:fs");
const path = require("node:path");
const { pipeline } = require("node:stream/promises");
const { promisify } = require("node:util");
const { createInflateRaw } = require("node:zlib");

const execute = promisify(execFile);
const release = Object.freeze({
  version: "15.2.1.10",
  url: "https://sp.thsi.cn/staticS3/mobileweb-upload-static-server.file/app_6/downloadcenter/THS_hevo_gc_15.2.1.10.exe",
  size: 431401184,
  digest: "469791a77080c275df6ad04205351c64a9fe80d8ac682fe7c191881d0b1c0fdf",
  executableDigest: "d794749327eabbf771510cdfb9b7305327dc7fc2f34f05b1875a290bfab70d6f",
  marketExecutableSha256: "60b541bc856e710dd7116eb773cf80c98644bbc51862c8d3ebf7e58a23ae9f72",
  lumiExecutableSha256: "a81186cc3fccf15f872b6231cf9cab78d80c0dbacb6a20dd1759fe35079f6ece",
  lumiArchive: "2.1.15.zip",
  offsets: [1487357, 388669068, 426997512, 426997750, 428025975, 428648977, 430428797],
});
const previousRelease = Object.freeze({
  version: "15.0.1.35",
  url: "https://sp.thsi.cn/staticS3/mobileweb-upload-static-server.file/app_6/downloadcenter/THS_hevo_gc_15.0.1.35.exe",
  size: 185555168,
  digest: "bcd1d3e96199e6496247635eee4fed092610572dd346dd73f598f8cae7bac6c3",
  executableDigest:
    "ebeeb2ca5362936c58d3f70b150febc09354c2bb7a80f3cab64c5d01353b6743",
  offsets: [1487033, 142833294, 181151282, 181151520, 182179745, 182802747, 184582567],
});
const releases = [release, previousRelease];
const signer = "9A4DEEBBA2A2E209490EE2A112836938D1DD9460";
const pending = new Map();
const noInstall = () => ({
  installed: false,
  version: null,
  executablePath: null,
});
// Verified local headers within each signed installer's embedded ZIP.
const members = [
  "install.7z",
  "SystemCore5.0.7z",
  "red/DonetRepair.bat",
  "red/Windows6.1-KB2999226-x64.msu",
  "red/Windows6.1-KB2999226-x86.msu",
  "red/Windows6.1-KB3063858-x64.msu",
  "red/Windows6.1-KB3063858-x86.msu",
];

function systemProgram(name) {
  return path.join(process.env.SystemRoot || "C:\\Windows", "System32", name);
}

function run(program, args, opts = {}) {
  return execute(program, args, {
    windowsHide: true,
    encoding: "utf8",
    maxBuffer: 16 * 1024 * 1024,
    cwd: path.dirname(systemProgram("tar.exe")),
    ...opts,
  });
}

async function hashFile(filename) {
  const hash = createHash("sha256");
  for await (const piece of createReadStream(filename)) hash.update(piece);
  return hash.digest("hex");
}

async function verifySigner(filename) {
  const script =
    "$ErrorActionPreference = 'Stop'; " +
    "$env:PSModulePath = $PSHOME + '\\Modules'; " +
    "$s = Get-AuthenticodeSignature -LiteralPath $env:ECHO_VOYAGER_SIGNED_FILE; " +
    "if ($s.Status -ne 'Valid' -or $s.SignerCertificate.Thumbprint -ne '" +
    signer +
    "') { exit 3 }";
  await run(
    systemProgram("WindowsPowerShell\\v1.0\\powershell.exe"),
    ["-NoLogo", "-NoProfile", "-NonInteractive", "-Command", script],
    {
      env: { ...process.env, ECHO_VOYAGER_SIGNED_FILE: filename },
      timeout: 90000,
    },
  );
}

async function requirePlainPath(filename, allowMissing = false) {
  // An installation rooted in a symbolic link or a directory junction may escape
  // the application's data directory. Check the complete path, including parents.
  let current = path.resolve(filename);
  for (;;) {
    try {
      if ((await fs.lstat(current)).isSymbolicLink())
        throw new Error("voyager_linked_path");
    } catch (error) {
      if (!allowMissing || error.code !== "ENOENT") throw error;
    }
    const parent = path.dirname(current);
    if (parent === current) break;
    current = parent;
  }
}

async function verifyInstalledBinary(filename, digest) {
  await requirePlainPath(filename);
  if ((await hashFile(filename)) !== digest)
    throw new Error("voyager_executable_integrity");
  await verifySigner(filename);
}

async function unpackZipMember(filename, handle, member, offset, destination, archiveSize) {
  const header = Buffer.alloc(30);
  if (
    (await handle.read(header, 0, 30, offset)).bytesRead !== 30 ||
    header.readUInt32LE(0) !== 0x04034b50 ||
    header.readUInt16LE(6) !== 0 ||
    header.readUInt16LE(8) !== 8 ||
    header.readUInt16LE(26) !== Buffer.byteLength(member)
  ) {
    throw new Error("voyager_invalid_payload");
  }
  const name = Buffer.alloc(header.readUInt16LE(26));
  await handle.read(name, 0, name.length, offset + 30);
  if (name.toString("utf8") !== member)
    throw new Error("voyager_invalid_payload");
  const start = offset + 30 + name.length + header.readUInt16LE(28);
  const size = header.readUInt32LE(18);
  const expanded = header.readUInt32LE(22);
  if (
    size === 0 ||
    start + size > archiveSize ||
    expanded > archiveSize
  ) {
    throw new Error("voyager_invalid_payload");
  }
  await pipeline(
    createReadStream(filename, { start, end: start + size - 1 }),
    createInflateRaw(),
    createWriteStream(destination, { flags: "wx" }),
  );
  if ((await fs.stat(destination)).size !== expanded)
    throw new Error("voyager_invalid_payload");
}

function safeMember(value) {
  const normalized = value.replaceAll("\\", "/").replace(/\/$/, "");
  return (
    normalized.length > 0 &&
    !/[\u0000-\u001f:]/.test(normalized) &&
    normalized
      .split("/")
      .every(
        (part) => part && part !== "." && part !== ".." && !/[. ]$/.test(part),
      )
  );
}

async function unpack7z(filename, directory) {
  const tar = systemProgram("tar.exe");
  const { stdout } = await run(tar, ["-tf", filename]);
  const files = stdout.trimEnd().split(/\r?\n/);
  if (!files.length || files.some((name) => !safeMember(name)))
    throw new Error("voyager_invalid_member");
  await run(tar, [
    "-xf",
    filename,
    "-C",
    directory,
    "--no-same-owner",
    "--no-same-permissions",
  ]);
}

async function stageRelease(rootDir, installerFile) {
  if (process.platform !== "win32") throw new Error("voyager_windows_required");
  await requirePlainPath(rootDir, true);
  await fs.mkdir(rootDir, { recursive: true });
  await requirePlainPath(rootDir);
  const work = await fs.mkdtemp(path.join(rootDir, ".install-"));
  const archive = path.join(work, "vendor.exe");
  const payload = path.join(work, "application");
  try {
    let selected = release;
    if (installerFile) {
      const fileSize = (await fs.stat(installerFile)).size;
      selected = releases.find((item) => item.size === fileSize);
      if (!selected) throw new Error("voyager_installer_integrity");
      await fs.copyFile(installerFile, archive);
    } else {
      await run(
        systemProgram("curl.exe"),
        [
          "--noproxy",
          "*",
          "--fail",
          "--silent",
          "--show-error",
          "--proto",
          "=https",
          "--connect-timeout",
          "30",
          "--retry",
          "2",
          "--max-time",
          "1800",
          "--max-filesize",
          String(release.size),
          "--output",
          archive,
          release.url,
        ],
        { timeout: 1900000 },
      );
    }
    if (
      (await fs.stat(archive)).size !== selected.size ||
      (await hashFile(archive)) !== selected.digest
    ) {
      throw new Error("voyager_installer_integrity");
    }
    await verifySigner(archive);
    await fs.mkdir(path.join(payload, "bin", "red"), { recursive: true });
    const handle = await fs.open(archive, "r");
    try {
      for (const [index, member] of members.entries()) {
        const target = member.startsWith("red/")
          ? path.join(payload, "bin", member)
          : path.join(work, member);
        await unpackZipMember(archive, handle, member, selected.offsets[index], target, selected.size);
      }
    } finally {
      await handle.close();
    }
    // Follow the vendor's ExtractInstall.bat layout without executing any vendor program.
    await unpack7z(path.join(work, "install.7z"), payload);
    await unpack7z(
      path.join(work, "SystemCore5.0.7z"),
      path.join(payload, "bin"),
    );
    if (selected.lumiArchive) {
      const lumi = path.join(payload, "lumi");
      const lumiZip = path.join(payload, selected.lumiArchive);
      await fs.mkdir(lumi, { recursive: true });
      await unpack7z(lumiZip, lumi);
      await fs.unlink(lumiZip);
      await verifyInstalledBinary(path.join(lumi, "Lumi.exe"), selected.lumiExecutableSha256);
      await verifyInstalledBinary(path.join(payload, "bin", "happExe.exe"), selected.marketExecutableSha256);
    }
    const executable = path.join(payload, "bin", "happ.exe");
    await verifyInstalledBinary(executable, selected.executableDigest);
    await fs.writeFile(
      path.join(payload, ".echo-distribution.json"),
      JSON.stringify({ version: selected.version, sha256: selected.digest }),
      { flag: "wx" },
    );
    await fs.rename(payload, path.join(rootDir, "application"));
  } finally {
    // This unique directory was just created by this invocation. The promoted
    // application and all prior generations are outside it.
    if (path.dirname(work) === rootDir)
      await fs.rm(work, { recursive: true, force: true });
  }
}

function createVoyagerPrivateInstall({ rootDir, installerFile }) {
  if (!rootDir || !path.isAbsolute(rootDir))
    throw new Error("voyager_invalid_root");
  const root = path.resolve(rootDir);
  if (root === path.parse(root).root) throw new Error("voyager_invalid_root");
  const application = path.join(root, "application");
  const executable = path.join(application, "bin", "happ.exe");

  async function status() {
    try {
      await fs.lstat(application);
    } catch (error) {
      if (error.code === "ENOENT") return noInstall();
      throw error;
    }
    await requirePlainPath(executable);
    const receipt = path.join(application, ".echo-distribution.json");
    await requirePlainPath(receipt);
    const record = JSON.parse(await fs.readFile(receipt, "utf8"));
    const installed = releases.find((item) => item.version === record.version && item.digest === record.sha256);
    if (!installed || (await hashFile(executable)) !== installed.executableDigest)
      throw new Error("voyager_install_conflict");
    const marketExecutablePath = path.join(application, "bin", "happExe.exe");
    if (installed.marketExecutableSha256) {
      await requirePlainPath(marketExecutablePath);
      if ((await hashFile(marketExecutablePath)) !== installed.marketExecutableSha256)
        throw new Error("voyager_install_conflict");
    }
    return {
      installed: true,
      version: installed.version,
      executablePath: executable,
      ...(installed.marketExecutableSha256 && {
        marketExecutablePath,
        marketExecutableSha256: installed.marketExecutableSha256,
        lumiExecutablePath: path.join(application, "lumi", "Lumi.exe"),
        lumiExecutableSha256: installed.lumiExecutableSha256,
      }),
    };
  }

  function install() {
    if (!pending.has(root)) {
      pending.set(
        root,
        (async () => {
          const before = await status();
          if (before.installed) return before;
          try {
            await stageRelease(root, installerFile);
          } catch (error) {
            // Another host can win the atomic rename. Only accept its verified result.
            if (
              !["EEXIST", "ENOTEMPTY", "EPERM"].includes(error.code) ||
              !(await status()).installed
            )
              throw error;
          }
          return status();
        })().finally(() => pending.delete(root)),
      );
    }
    return pending.get(root);
  }
  return { status, install };
}

module.exports = { createVoyagerPrivateInstall, voyagerRelease: release };
