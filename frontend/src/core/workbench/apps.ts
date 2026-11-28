import { useSyncExternalStore } from "react";

import { currentActorScope } from "@/core/auth/api";

export type WorkbenchBuiltinIcon =
  | "mail"
  | "projects"
  | "trading"
  | "securities-chart"
  | "design"
  | "narrative"
  | "evolution"
  | "intelligence"
  | "community";

export interface WorkbenchBuiltinApp {
  id: string;
  moduleId: string;
  name: string;
  description: string;
  workspaceRoute: string;
  launchUrl: string;
  icon: WorkbenchBuiltinIcon;
  /** Core surfaces ship with the shell; remote surfaces are installed on demand. */
  delivery: "core" | "remote";
  /** Cloud catalog id and extracted package directory for remote surfaces. */
  cloudId?: string;
  packageId?: string;
  /** Runtime ModulePlugin name when this surface has a live plugin lifecycle. */
  runtimePlugin?: string;
}

/** Native Echo pages that can also live in the browser desktop and Dock. */
export const WORKBENCH_BUILTIN_APPS: readonly WorkbenchBuiltinApp[] = [
  { id: "mail", moduleId: "mail", name: "邮箱", description: "统一收件箱、邮件总结与智能写作",
    workspaceRoute: "/workspace/mail", launchUrl: "echo://workspace/mail", icon: "mail", delivery: "core" },
  {
    id: "projects",
    moduleId: "projects",
    name: "项目管理",
    description: "里程碑、风险与项目协作",
    workspaceRoute: "/workspace/projects",
    launchUrl: "echo://workspace/projects",
    icon: "projects",
    delivery: "remote",
    cloudId: "workbench_projects",
    packageId: "projects",
  },
  {
    id: "paper-trading",
    moduleId: "paper.trading",
    name: "模拟炒股",
    description: "策略验证与模拟交易",
    workspaceRoute: "/workspace/paper-trading",
    launchUrl: "echo://workspace/paper-trading",
    icon: "trading",
    delivery: "remote",
    cloudId: "workbench_paper-trading",
    packageId: "paper-trading",
    runtimePlugin: "paper_trading",
  },
  {
    id: "securities",
    moduleId: "securities",
    name: "同花顺远航版",
    description: "在证券工作台使用同花顺远航版原版界面",
    workspaceRoute: "/workspace/securities",
    launchUrl: "echo://workspace/securities",
    icon: "securities-chart",
    delivery: "remote",
    cloudId: "workbench_securities",
    packageId: "securities",
  },
  {
    id: "design",
    moduleId: "design",
    name: "设计画布",
    description: "视觉创作、素材编排与设计工作流",
    workspaceRoute: "/workspace/design",
    launchUrl: "echo://workspace/design",
    icon: "design",
    delivery: "remote",
    cloudId: "workbench_design",
    packageId: "design",
  },
  {
    id: "narrative",
    moduleId: "narrative",
    name: "叙事工坊",
    description: "角色、世界观、剧情分支与正典协作",
    workspaceRoute: "/workspace/narrative",
    launchUrl: "echo://workspace/narrative",
    icon: "narrative",
    delivery: "remote",
    cloudId: "workbench_narrative",
    packageId: "narrative_studio",
    runtimePlugin: "narrative_studio",
  },
  {
    id: "evolution",
    moduleId: "evolution",
    name: "自进化",
    description: "从真实任务中学习、审批候选改进并安全灰度回滚",
    workspaceRoute: "/workspace/evolution",
    launchUrl: "echo://workspace/evolution",
    icon: "evolution",
    delivery: "core",
  },
  {
    id: "intelligence",
    moduleId: "intelligence",
    name: "自动化",
    description: "持续跟踪主题与情报",
    workspaceRoute: "/workspace/intelligence?surface=chat",
    launchUrl: "echo://workspace/intelligence",
    icon: "intelligence",
    delivery: "remote",
    cloudId: "workbench_intelligence",
    packageId: "intelligence",
  },
  {
    id: "community",
    moduleId: "community",
    name: "广场",
    description: "大家分享的玩法、技能与应用",
    workspaceRoute: "/workspace/community",
    launchUrl: "echo://workspace/community",
    icon: "community",
    delivery: "core",
  },
];

export interface WorkspaceWebShortcut {
  id: string;
  name: string;
  url: string;
  logoUrl?: string;
}

export function workspaceWebAppRoute(shortcut: {
  url: string;
  name?: string;
}): string {
  const params = new URLSearchParams({ url: shortcut.url });
  if (shortcut.name) params.set("title", shortcut.name);
  return `/workspace/web-app?${params.toString()}`;
}

const STORAGE_KEY = "echo:workbench:workspace-web-shortcuts.v1";
const CHANGE_EVENT = "echo:workbench-web-shortcuts-changed";
const EMPTY_SHORTCUTS: readonly WorkspaceWebShortcut[] = [];
let cache: {
  scope: string;
  items: readonly WorkspaceWebShortcut[];
} | null = null;

export function workspaceWebShortcutKey(
  scope = currentActorScope(),
): string {
  return `${STORAGE_KEY}:${encodeURIComponent(scope)}`;
}

/** Remove the account's pinned web apps at explicit sign-out. */
export function clearWorkspaceWebShortcutsForScope(
  scope = currentActorScope(),
): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.removeItem(workspaceWebShortcutKey(scope));
    cache = null;
  } catch {
    // Storage unavailable: there is nothing durable to clear.
  }
}

function isWebUrl(value: string): boolean {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
}

function shortcutId(url: string): string {
  return `web:${url}`;
}

function sanitizeShortcut(value: unknown): WorkspaceWebShortcut | null {
  if (!value || typeof value !== "object") return null;
  const candidate = value as Partial<WorkspaceWebShortcut>;
  const name = typeof candidate.name === "string" ? candidate.name.trim() : "";
  const url = typeof candidate.url === "string" ? candidate.url.trim() : "";
  if (!name || !isWebUrl(url)) return null;
  const logoUrl =
    typeof candidate.logoUrl === "string" && isWebUrl(candidate.logoUrl)
      ? candidate.logoUrl
      : undefined;
  return {
    id: shortcutId(url),
    name: name.slice(0, 80),
    url,
    ...(logoUrl ? { logoUrl } : {}),
  };
}

function readShortcuts(): readonly WorkspaceWebShortcut[] {
  const scope = currentActorScope();
  if (cache?.scope === scope) return cache.items;
  if (typeof window === "undefined") return EMPTY_SHORTCUTS;
  try {
    const parsed = JSON.parse(
      window.localStorage.getItem(workspaceWebShortcutKey(scope)) || "[]",
    );
    const items = Array.isArray(parsed)
      ? parsed
          .map(sanitizeShortcut)
          .filter((item): item is WorkspaceWebShortcut => Boolean(item))
      : [];
    cache = {
      scope,
      items: Array.from(
        new Map(items.map((item) => [item.url, item])).values(),
      ),
    };
  } catch {
    cache = { scope, items: [] };
  }
  return cache.items;
}

function emitChange(): void {
  cache = null;
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

function writeShortcuts(items: readonly WorkspaceWebShortcut[]): void {
  try {
    window.localStorage.setItem(
      workspaceWebShortcutKey(),
      JSON.stringify(items),
    );
    emitChange();
  } catch {
    // Private browsing or a full storage quota should not break navigation.
  }
}

export function setWorkspaceWebShortcut(
  shortcut: Omit<WorkspaceWebShortcut, "id">,
  pinned: boolean,
): void {
  if (typeof window === "undefined") return;
  const clean = sanitizeShortcut(shortcut);
  if (!clean) return;
  const current = readShortcuts();
  const next = pinned
    ? current.some((item) => item.url === clean.url)
      ? current.map((item) => item.url === clean.url ? clean : item)
      : [...current, clean]
    : current.filter((item) => item.url !== clean.url);
  writeShortcuts(next);
}

export function moveWorkspaceWebShortcut(id: string, direction: -1 | 1): void {
  const items = [...readShortcuts()];
  const index = items.findIndex((item) => item.id === id);
  const target = index + direction;
  if (index < 0 || target < 0 || target >= items.length) return;
  [items[index], items[target]] = [items[target]!, items[index]!];
  writeShortcuts(items);
}

function subscribe(listener: () => void): () => void {
  const onChange = () => {
    cache = null;
    listener();
  };
  const onStorage = (event: StorageEvent) => {
    if (event.key === workspaceWebShortcutKey()) onChange();
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener("storage", onStorage);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener("storage", onStorage);
  };
}

export function useWorkspaceWebShortcuts(): readonly WorkspaceWebShortcut[] {
  return useSyncExternalStore(subscribe, readShortcuts, () => EMPTY_SHORTCUTS);
}

export function resetWorkspaceWebShortcutCache(): void {
  cache = null;
}
