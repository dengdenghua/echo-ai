import { Blob as NodeBlob } from "node:buffer";
import { createHash, webcrypto } from "node:crypto";
import { afterEach, expect, it, vi } from "vitest";
import {
  supportsOfficialDaily,
  verifyBundledSecurities,
} from "./securities-release";

const files = ["app.json", "dist/index.html", "dist/assets/main.js"];
const content = ["{}", "<html></html>", "export default 1;"];
const hash = createHash("sha256");
for (const [i, path] of files.entries())
  hash.update(path + "\0" + content[i] + "\0");
const record = {
  id: "securities",
  version: "1.2.0",
  digest: hash.digest("hex"),
  files,
};
afterEach(() => vi.unstubAllGlobals());

it("compares the same-origin package files against the host release digest", async () => {
  const prefix = "/api/workbench-packages/securities/assets/";
  const fetcher = vi.fn(async (url: string) => {
    const index = files.indexOf(url.slice(prefix.length));
    return new Response(content[index], { status: index < 0 ? 404 : 200 });
  });
  vi.stubGlobal("fetch", fetcher);
  vi.stubGlobal("crypto", webcrypto);
  vi.stubGlobal("Blob", NodeBlob);
  const signal = new AbortController().signal;
  expect(await verifyBundledSecurities("1.2.0", signal, record)).toBe(true);
  expect(fetcher.mock.calls.map(([url]) => url)).toEqual(
    files.map((file) => prefix + file),
  );
  for (const call of fetcher.mock.calls)
    expect(call).toEqual([
      expect.any(String),
      {
        signal,
        credentials: "same-origin",
        redirect: "error",
        cache: "no-store",
      },
    ]);
  fetcher.mockResolvedValue(new Response("modified"));
  expect(await verifyBundledSecurities("1.2.0", signal, record)).toBe(false);
  expect(await verifyBundledSecurities("1.2.1", signal, record)).toBe(false);
  expect(
    await verifyBundledSecurities("1.2.0", signal, {
      ...record,
      files: ["https://other.invalid"],
    }),
  ).toBe(false);
});

it("only supports stable releases providing the official-daily receiver", () => {
  for (const version of ["1.0.0", "1.1.0", "1.2.0-beta", "1.2", ""])
    expect(supportsOfficialDaily(version)).toBe(false);
  for (const version of ["1.2.0", "1.20.0", "2.0.0"])
    expect(supportsOfficialDaily(version)).toBe(true);
});
