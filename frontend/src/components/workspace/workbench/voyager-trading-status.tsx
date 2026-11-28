import { useEffect, useState } from "react";
import {
  securitiesCopyFromFlag,
  type SecuritiesCopy,
} from "@/core/i18n/locales/securities";
import { useOptionalAuth } from "@/providers/AuthProvider";
import {
  readSimulationTradingStatus,
  type readVoyagerTradingStatus,
} from "./voyager-trading";

type Status = Awaited<
  ReturnType<typeof readVoyagerTradingStatus>
>["simulation"];

function simulationLabel(
  status: Status | null,
  copy: SecuritiesCopy["voyagerTradingStatus"],
) {
  if (!status) return copy.checking;
  if (status.running) return copy.ready;
  if (!status.error) return copy.stopped;
  if (status.httpStatus === 401) return copy.authRequired;
  if (status.httpStatus === 403) return copy.forbidden;
  if (status.httpStatus === 404) return copy.notFound;
  return copy.unavailable(status.error);
}

export function VoyagerTradingStatus({ zh, version }: { zh: boolean; version?: string }) {
  const auth = useOptionalAuth();
  const [status, setStatus] = useState<Status | null>(null);
  const copy = securitiesCopyFromFlag(zh).voyagerTradingStatus;
  useEffect(() => {
    setStatus(null);
    if (auth?.isLoading) return;
    let controller: AbortController | undefined;
    const check = () => {
      controller?.abort();
      controller = new AbortController();
      const { signal } = controller;
      void readSimulationTradingStatus(signal).then((simulation) => {
        if (!signal.aborted) setStatus(simulation);
      });
    };
    check();
    window.addEventListener("focus", check);
    window.addEventListener("online", check);
    return () => {
      controller?.abort();
      window.removeEventListener("focus", check);
      window.removeEventListener("online", check);
    };
  }, [auth?.isLoading, auth?.user?.user_id]);
  const label = simulationLabel(status, copy);
  return (
    <div
      role="status"
      className="shrink-0 truncate border-t border-border px-3 py-1 text-xs text-muted-foreground"
      title={label}
    >
      {version && `${copy.voyagerPrefix} ${version} · `}
      {label} · {copy.liveDisconnected}
    </div>
  );
}
