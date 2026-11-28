import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { FileClock, Square } from "lucide-react";
import { securitiesCopyFromFlag } from "@/core/i18n/locales/securities";
import { readMarketFile, type SecurityMarketData } from "./market-data";

interface FileFollowProps {
  zh: boolean;
  onData: (records: SecurityMarketData[]) => Promise<void>;
}

declare global {
  interface Window {
    showOpenFilePicker?: (options: {
      multiple: boolean;
      types: { description: string; accept: Record<string, string[]> }[];
    }) => Promise<FileSystemFileHandle[]>;
  }
}

const intervalMs = 4000;

export function FileFollow({ zh, onData }: FileFollowProps) {
  const [phase, setPhase] = useState<"idle" | "choosing" | "following">("idle");
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const cancel = useRef<(() => void) | null>(null);
  const deliver = useRef(onData);
  useLayoutEffect(() => {
    deliver.current = onData;
  }, [onData]);

  const stop = useCallback(() => {
    cancel.current?.();
    cancel.current = null;
    setPhase("idle");
    setName("");
    setError("");
  }, []);
  useEffect(() => {
    window.addEventListener("pagehide", stop);
    return () => {
      cancel.current?.();
      cancel.current = null;
      window.removeEventListener("pagehide", stop);
    };
  }, [stop]);

  const copy = securitiesCopyFromFlag(zh).fileFollow;
  const openFilePicker =
    typeof window !== "undefined" ? window.showOpenFilePicker : undefined;
  if (typeof openFilePicker !== "function") return null;
  async function choose() {
    if (cancel.current || typeof openFilePicker !== "function") return;
    let stopped = false;
    let timer: number | undefined;
    cancel.current = () => {
      stopped = true;
      window.clearTimeout(timer);
    };
    setPhase("choosing");
    setError("");
    try {
      const [handle] = await openFilePicker({
        multiple: false,
        types: [
          {
            description: copy.pickerDescription,
            accept: {
              "text/csv": [".csv"],
              "text/tab-separated-values": [".tsv"],
              "text/plain": [".txt"],
            },
          },
        ],
      });
      if (stopped) return;
      if (!handle) {
        stop();
        return;
      }
      setName(handle.name);
      setPhase("following");
      let imported = "";
      let invalid = "";
      async function check(fileHandle: FileSystemFileHandle) {
        if (stopped) return;
        try {
          const file = await fileHandle.getFile();
          if (stopped) return;
          const fingerprint = `${file.lastModified}:${file.size}`;
          if (fingerprint === imported) {
            invalid = "";
            setError("");
          } else if (fingerprint !== invalid) {
            let records: SecurityMarketData[];
            try {
              records = await readMarketFile(file);
            } catch (cause) {
              // A producer can leave an incomplete export while rewriting it.
              // Preserve the last import and parse again when the file changes.
              if (!(cause instanceof DOMException)) invalid = fingerprint;
              throw cause;
            }
            if (stopped) return;
            await deliver.current(records);
            if (stopped) return;
            imported = fingerprint;
            invalid = "";
            setError("");
          }
        } catch (cause) {
          if (stopped) return;
          if (
            cause instanceof DOMException &&
            ["NotAllowedError", "SecurityError", "NotFoundError"].includes(
              cause.name,
            )
          ) {
            stop();
            setError(copy.accessEnded);
            return;
          }
          setError(
            cause instanceof Error ? cause.message : copy.readFailed,
          );
        } finally {
          // Serialize getFile, parsing and delivery, even on slow disk/storage.
          if (!stopped)
            timer = window.setTimeout(() => {
              void check(fileHandle);
            }, intervalMs);
        }
      }
      await check(handle);
    } catch (cause) {
      if (stopped) return;
      stop();
      if (!(cause instanceof DOMException && cause.name === "AbortError"))
        setError(copy.pickerUnavailable);
    }
  }
  const idle = phase === "idle";
  const description = copy.description;
  return (
    <div className="relative flex min-w-0 flex-col items-start">
      <button
        className="sd-button"
        type="button"
        title={name ? `${name} · ${description}` : description}
        onClick={idle ? () => void choose() : stop}
      >
        {idle ? (
          <FileClock size={15} aria-hidden="true" />
        ) : (
          <Square size={13} aria-hidden="true" />
        )}
        {idle ? copy.follow : phase === "choosing" ? copy.cancel : copy.stop}
      </button>
      {name && (
        <span
          role="status"
          className="max-w-32 truncate text-xs text-muted-foreground"
          title={name}
        >
          {name}
        </span>
      )}
      {error && (
        <p
          role="alert"
          className="absolute right-0 top-full z-20 mt-1 w-64 rounded border bg-background p-2 text-xs text-destructive shadow-sm"
        >
          {error}
        </p>
      )}
    </div>
  );
}
