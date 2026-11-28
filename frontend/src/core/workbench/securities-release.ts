import { externalFetch } from "@/core/api/request";

interface BundledRelease {
  id: string;
  version: string;
  digest: string;
  files?: string[];
}

// This release record belongs to the host build, outside all installed app packages.
const records = import.meta.glob<BundledRelease>(
  "../../../../extensions/workbench-release-records/securities.json",
  {
    eager: true,
    import: "default",
  },
);

export function supportsOfficialDaily(version: string): boolean {
  if (!/^\d+\.\d+\.\d+$/.test(version)) return false;
  const [major, minor] = version.split(".").map(Number);
  return major! > 1 || (major === 1 && minor! >= 2);
}

/** Legacy gateways return local integrity status without identifying the publisher. */
export async function verifyBundledSecurities(
  version: string,
  signal: AbortSignal,
  record = Object.values(records)[0],
): Promise<boolean> {
  if (
    record?.id !== "securities" ||
    record.version !== version ||
    !record.files?.length ||
    !globalThis.crypto?.subtle
  )
    return false;
  const prefix = "/api/workbench-packages/securities/assets/";
  const pieces: BlobPart[] = [];
  let bytes = 0;
  const encoder = new TextEncoder();
  try {
    // Reproduce the host's path-NUL-content-NUL SHA-256 in build order.
    // Limit concurrent gateway integrity scans during this one-time check.
    for (let start = 0; start < record.files.length; start += 3) {
      const batch = record.files.slice(start, start + 3);
      const data = await Promise.all(
        batch.map(async (file) => {
          if (
            file !== "app.json" &&
            !/^dist\/(?:[a-zA-Z0-9_-]+\/)*[a-zA-Z0-9_.-]+$/.test(file)
          )
            throw new Error("invalid asset");
          const response = await externalFetch(prefix + file, {
            signal,
            cache: "no-store",
            credentials: "same-origin",
            redirect: "error",
          });
          if (!response.ok) throw new Error("unavailable asset");
          return response.arrayBuffer();
        }),
      );
      for (const [i, value] of data.entries()) {
        bytes += value.byteLength;
        if (bytes > 32 * 1024 * 1024) return false;
        pieces.push(
          encoder.encode(batch[i] + "\0"),
          value,
          new Uint8Array([0]),
        );
      }
    }
    const result = await crypto.subtle.digest(
      "SHA-256",
      await new Blob(pieces).arrayBuffer(),
    );
    return (
      Array.from(new Uint8Array(result), (b) =>
        b.toString(16).padStart(2, "0"),
      ).join("") === record.digest
    );
  } catch {
    return false;
  }
}
