"use strict";

const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const test = require("node:test");
const {
  createVoyagerPrivateInstall,
  voyagerRelease,
} = require("../electron/voyager-private-install.cjs");

async function fixture(t) {
  const directory = await fs.mkdtemp(
    path.join(os.tmpdir(), "echo-test-voyager-"),
  );
  t.after(async () => {
    assert.equal(path.dirname(directory), os.tmpdir());
    await fs.rm(directory, { recursive: true, force: true });
  });
  return { directory, rootDir: path.join(directory, "private") };
}

test("status reads only the requested private application and never creates it", async (t) => {
  const { rootDir } = await fixture(t);
  const app = createVoyagerPrivateInstall({ rootDir });
  assert.deepEqual(await app.status(), {
    installed: false,
    version: null,
    executablePath: null,
  });
  await assert.rejects(fs.stat(rootDir), { code: "ENOENT" });
  assert.throws(
    () => createVoyagerPrivateInstall({ rootDir: "." }),
    /invalid_root/,
  );
  assert.throws(
    () => createVoyagerPrivateInstall({ rootDir: path.parse(rootDir).root }),
    /invalid_root/,
  );
});

test(
  "a failed offline install cleans its staging area and concurrent callers share the result",
  {
    skip: process.platform !== "win32",
  },
  async (t) => {
    const { directory, rootDir } = await fixture(t);
    const installerFile = path.join(directory, "not-the-distribution.exe");
    await fs.writeFile(installerFile, "untrusted");
    const first = createVoyagerPrivateInstall({ rootDir, installerFile });
    const second = createVoyagerPrivateInstall({ rootDir, installerFile });
    const pending = first.install();
    assert.equal(second.install(), pending);
    await assert.rejects(pending, /voyager_installer_integrity/);
    await assert.rejects(first.install(), /voyager_installer_integrity/);
    assert.deepEqual(await fs.readdir(rootDir), []);
    assert.equal(await fs.readFile(installerFile, "utf8"), "untrusted");
  },
);

test("an existing unrecognized application is retained on a repair request", async (t) => {
  const { rootDir } = await fixture(t);
  const bin = path.join(rootDir, "application", "bin");
  await fs.mkdir(bin, { recursive: true });
  const foreign = path.join(bin, "happ.exe");
  await fs.writeFile(foreign, "original local file");
  const app = createVoyagerPrivateInstall({ rootDir });
  await assert.rejects(app.install());
  assert.equal(await fs.readFile(foreign, "utf8"), "original local file");
});

test("an installation root below a junction cannot write into the linked directory", {
  skip: process.platform !== "win32",
}, async (t) => {
  const { directory } = await fixture(t);
  const outside = path.join(directory, "other");
  const link = path.join(directory, "linked");
  await fs.mkdir(outside);
  await fs.symlink(outside, link, "junction");
  const app = createVoyagerPrivateInstall({
    rootDir: path.join(link, "private"), installerFile: path.join(directory, "unused"),
  });
  await assert.rejects(app.install(), /voyager_linked_path/);
  assert.deepEqual(await fs.readdir(outside), []);
});

test(
  "the real pinned release installs offline and reports its private executable path",
  {
    skip:
      process.platform !== "win32" || !process.env.ECHO_TEST_VOYAGER_INSTALLER,
    timeout: 180000,
  },
  async (t) => {
    const { rootDir } = await fixture(t);
    const app = createVoyagerPrivateInstall({
      rootDir,
      installerFile: process.env.ECHO_TEST_VOYAGER_INSTALLER,
    });
    const installed = await app.install();
    const expectedVersion = process.env.ECHO_TEST_VOYAGER_INSTALL_VERSION || voyagerRelease.version;
    const bin = path.join(rootDir, "application", "bin");
    assert.deepEqual(installed, {
      installed: true,
      executablePath: path.join(bin, "happ.exe"),
      version: expectedVersion,
      ...(expectedVersion === voyagerRelease.version && {
        marketExecutablePath: path.join(bin, "happExe.exe"),
        marketExecutableSha256: voyagerRelease.marketExecutableSha256,
        lumiExecutablePath: path.join(rootDir, "application", "lumi", "Lumi.exe"),
        lumiExecutableSha256: voyagerRelease.lumiExecutableSha256,
      }),
    });
    assert.deepEqual(await app.install(), installed);
    assert.deepEqual(await app.status(), installed);
    assert.ok((await fs.stat(path.join(bin, "SystemCore5.0"))).isDirectory());
    assert.ok(
      (await fs.stat(path.join(bin, "red", "DonetRepair.bat"))).isFile(),
    );
    if (expectedVersion === voyagerRelease.version) {
      assert.ok((await fs.stat(path.join(rootDir, "application", "lumi", "resources", "payload-manifest.json"))).isFile());
      await assert.rejects(fs.stat(path.join(rootDir, "application", voyagerRelease.lumiArchive)), {code: "ENOENT"});
    }
    const marker = path.join(rootDir, "application", ".echo-distribution.json");
    await fs.writeFile(
      marker,
      JSON.stringify({ version: expectedVersion, sha256: "foreign" }),
    );
    await assert.rejects(app.status(), /voyager_install_conflict/);
    assert.equal(
      JSON.parse(await fs.readFile(marker, "utf8")).sha256,
      "foreign",
    );
  },
);
