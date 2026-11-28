"use strict";

const { execSync } = require("node:child_process");
const path = require("node:path");

// electron-builder invokes beforePack on the native Windows release runner.
// npm's bundled shrinkwrap can reference a mirror; force the official registry
// for every tarball and verify its checked-in lockfile integrity.
module.exports = async ({ electronPlatformName }) => {
  if (electronPlatformName !== "win32") return;
  execSync("npm ci --omit=dev --ignore-scripts --no-audit --no-fund --registry=https://registry.npmjs.org --replace-registry-host=always", {
    cwd: path.resolve(__dirname, "../electron-tools/hithink-finance"),
    stdio: "inherit",
    windowsHide: true,
  });
};
