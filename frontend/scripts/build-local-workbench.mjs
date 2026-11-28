// Build the existing standalone page into the source-checkout marketplace layout.
import { mkdir, mkdtemp, readFile, readdir, rename, writeFile, rm } from "node:fs/promises";
import { createHash } from "node:crypto";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { build, loadConfigFromFile } from "vite";
import react from "@vitejs/plugin-react";

const frontend = fileURLToPath(new URL("../", import.meta.url));
const packages = {
  securities: { route: "/workspace/securities" },
  projects: {
    name: "项目管理",
    description: "里程碑、风险与项目协作",
    route: "/workspace/projects",
    module: "projects",
    // Project records belong to the host, never to the removable UI package.
    data: [],
  },
  self_evolution: {
    name: "自进化",
    description: "双螺旋、候选基因、治理与审计",
    route: "/workspace/evolution",
    module: "evolution",
  },
  design: {
    name: "设计画布",
    description: "视觉创作、素材编排与设计工作流",
    route: "/workspace/design",
    module: "design",
  },
  narrative_studio: {
    name: "叙事工坊",
    description: "角色、世界观、剧情分支与正典协作",
    route: "/workspace/narrative",
    module: "narrative",
    version: "0.2.0",
    runtime: "narrative_studio",
    data: ["narrative-studio"],
  },
  "paper-trading": {
    name: "模拟炒股",
    description: "策略验证与模拟交易",
    route: "/workspace/paper-trading",
    module: "paper.trading",
    runtime: "paper_trading",
    data: [],
  },
  intelligence: {
    name: "自动化",
    description: "持续跟踪主题与情报",
    route: "/workspace/intelligence",
    module: "intelligence",
  },
  community: {
    name: "广场",
    description: "大家分享的玩法、技能与应用",
    route: "/workspace/community",
    module: "community",
  },
};
const packageId = process.argv[2] || "self_evolution";
if (!Object.hasOwn(packages, packageId))
  throw new Error(`Unsupported workbench: ${packageId}`);
const output = path.resolve(
  frontend,
  "../extensions/workbench-apps",
  packageId,
);
// Package metadata is source-controlled; rebuilding assets must not reset
// upstream permissions, release notes or data ownership declarations. The
// page title follows the manifest name too (intelligence is 自动化, not 订阅).
const manifest = JSON.parse(
  await readFile(path.join(output, "app.json"), "utf8"),
);
if (manifest.id !== packageId)
  throw new Error("Workbench manifest id mismatch");
const loaded = await loadConfigFromFile(
  { command: "build", mode: "production" },
  path.join(frontend, "vite.config.ts"),
);
if (!loaded) throw new Error("Missing frontend Vite configuration");
const temporary = await mkdtemp(path.join(frontend, ".workbench-build-"));
try {
  await writeFile(
    path.join(temporary, "index.html"),
    `<!doctype html><html lang="zh"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0"><title>${manifest.name}</title></head><body><div id="root"></div><script type="module" src="../src/workbenches/entries/${packageId}.tsx"></script></body></html>`,
  );
  await build({
    configFile: false,
    root: temporary,
    base: "./",
    publicDir: false,
    define: loaded.config.define,
    resolve: loaded.config.resolve,
    plugins: [react()],
    css: { postcss: frontend },
    build: { outDir: path.join(output, "dist"), emptyOutDir: true },
  });
  if (packageId === "securities") {
    // Match the publisher's sha256:path-null-content format. The desktop
    // backend ships this build record separately from user-installed packages.
    const hash = createHash("sha256");
    const files = ["app.json"];
    async function hashDirectory(relative) {
      const entries = await readdir(path.join(output, relative), { withFileTypes: true });
      entries.sort((a, b) => a.name < b.name ? -1 : a.name > b.name ? 1 : 0);
      for (const entry of entries.filter((item) => item.isFile())) {
        const filename = path.posix.join(relative, entry.name);
        files.push(filename);
        hash.update(filename + "\0").update(await readFile(path.join(output, filename))).update("\0");
      }
      for (const entry of entries.filter((item) => item.isDirectory())) {
        await hashDirectory(path.posix.join(relative, entry.name));
      }
    }
    // The release payload contains the manifest and Vite's dist directory.
    hash.update("app.json\0").update(await readFile(path.join(output, "app.json"))).update("\0");
    await hashDirectory("dist");
    const records = path.resolve(output, "../../workbench-release-records");
    await mkdir(records, { recursive: true });
    const record = path.join(records, packageId + ".json");
    const staged = record + "." + process.pid + ".tmp";
    await writeFile(staged, JSON.stringify({ id: packageId, version: manifest.version, digest: hash.digest("hex"), files }) + "\n");
    await rename(staged, record);
  }
  console.log(`Workbench package ready: ${output}`);
} finally {
  if (path.dirname(temporary) !== frontend.replace(/[\\/]$/, "")) {
    throw new Error("Temporary build path escaped the frontend directory");
  }
  await rm(temporary, { recursive: true, force: true });
}
