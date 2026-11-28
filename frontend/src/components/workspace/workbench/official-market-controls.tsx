import { useLayoutEffect, useRef, useState, type FormEvent } from "react";
import type { SecurityMarketData } from "@/app/workspace/securities/market-data";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { currentActorScope } from "@/core/auth/api";
import { securitiesCopyFromFlag } from "@/core/i18n/locales/securities";
import { useOptionalAuth } from "@/providers/AuthProvider";
import type { EchoElectronAPI } from "@/types/electron";

type Bridge = NonNullable<EchoElectronAPI["hithinkMarket"]>;
type Props = { zh: boolean; onData: (data: SecurityMarketData) => void };
type Phase =
  | "checking"
  | "unavailable"
  | "failed"
  | "idle"
  | "authorizing"
  | "connected"
  | "loading"
  | "disconnecting";

function errorCode(error: unknown) {
  const message = error instanceof Error ? error.message : String(error);
  return /\bHT_[A-Z_]+\b/.exec(message)?.[0] ?? "HT_SERVICE";
}

// A new account or route may mount while the previous disconnect is in flight.
const releases = new WeakMap<Bridge, Promise<void>>();
function disconnect(bridge: Bridge) {
  const existing = releases.get(bridge);
  if (existing) return existing;
  const pending = bridge.disconnect().finally(() => releases.delete(bridge));
  releases.set(bridge, pending);
  return pending;
}

export function OfficialMarketControls({ zh, onData }: Props) {
  const auth = useOptionalAuth();
  const bridge =
    window.top === window &&
    window.echo?.isElectron === true &&
    window.echo.platform === "win32"
      ? window.echo.hithinkMarket
      : null;
  if (!bridge || auth?.isLoading) return null;
  if (
    !auth?.isAuthenticated ||
    !auth.authStatus?.enabled ||
    !auth.user ||
    auth.user.is_account_free
  ) {
    const copy = securitiesCopyFromFlag(zh).officialMarketControls;
    return (
      <p className="px-3 py-2 text-xs text-muted-foreground">
        {copy.messages.HT_ACTOR}
      </p>
    );
  }
  return (
    <MarketSession
      key={currentActorScope(auth.user)}
      bridge={bridge}
      zh={zh}
      onData={onData}
    />
  );
}

function MarketSession({ zh, onData, bridge }: Props & { bridge: Bridge }) {
  const [phase, setPhase] = useState<Phase>("checking");
  const [error, setError] = useState("");
  const [exchange, setExchange] = useState("sh");
  const [code, setCode] = useState("");
  const [last, setLast] = useState<{ symbol: string; date: string } | null>(
    null,
  );
  const [attempt, setAttempt] = useState(0);
  const generation = useRef(0);
  const ownsSession = useRef(false);

  useLayoutEffect(() => {
    const id = ++generation.current;
    // Deferring the first IPC also avoids taking the session on StrictMode's probe mount.
    void (async () => {
      try {
        await releases.get(bridge);
        if (id !== generation.current) return;
        ownsSession.current = true;
        const status = await bridge.status();
        if (id !== generation.current) return;
        ownsSession.current = status.authorized;
        setPhase(
          !status.available
            ? "unavailable"
            : status.authorized
              ? "connected"
              : "idle",
        );
      } catch (cause) {
        if (id !== generation.current) return;
        setError(errorCode(cause));
        setPhase("failed");
      }
    })();
    return () => {
      generation.current = generation.current + 1;
      if (ownsSession.current) {
        ownsSession.current = false;
        void disconnect(bridge).catch(() => undefined);
      }
    };
  }, [bridge, attempt]);

  async function authorize() {
    const id = ++generation.current;
    ownsSession.current = true;
    setError("");
    setPhase("authorizing");
    try {
      await bridge.authorize();
      if (id === generation.current) setPhase("connected");
    } catch (cause) {
      if (id !== generation.current) return;
      setError(errorCode(cause));
      setPhase("idle");
    }
  }

  async function stop() {
    const id = ++generation.current;
    setError("");
    setPhase("disconnecting");
    setLast(null);
    try {
      await disconnect(bridge);
      if (id !== generation.current) return;
      ownsSession.current = false;
      setPhase("idle");
    } catch (cause) {
      if (id !== generation.current) return;
      setError(errorCode(cause));
      setPhase("failed");
    }
  }

  async function query(event: FormEvent) {
    event.preventDefault();
    if (phase !== "connected") return;
    const digits = code.trim();
    if (!/^\d{6}$/.test(digits)) {
      setError("HT_SYMBOL");
      return;
    }
    const id = ++generation.current;
    setError("");
    setPhase("loading");
    try {
      const data = await bridge.daily(exchange + digits);
      if (id !== generation.current) return;
      if (!data.daily.length) throw new Error("HT_NO_DATA");
      const date = data.daily
        .reduce((latest, bar) => (bar.time > latest ? bar.time : latest), "")
        .slice(0, 10);
      onData(data);
      setLast({ symbol: data.symbol, date });
      setPhase("connected");
    } catch (cause) {
      if (id !== generation.current) return;
      const code = errorCode(cause);
      setError(code);
      setPhase(
        code === "HT_AUTH_REQUIRED" || code === "HT_ACTOR"
          ? "idle"
          : "connected",
      );
    }
  }

  const connected = phase === "connected" || phase === "loading";
  const working = phase === "authorizing" || phase === "loading";
  const copy = securitiesCopyFromFlag(zh).officialMarketControls;
  return (
    <section
      aria-label={copy.sectionAria}
      className="flex shrink-0 flex-wrap items-center gap-x-3 gap-y-1 border-b border-border px-3 py-1.5 text-xs"
    >
      {phase === "idle" && (
        <>
          <Button size="sm" variant="outline" onClick={() => void authorize()}>
            {copy.connectButton}
          </Button>
          <span className="text-muted-foreground">{copy.authorizeHint}</span>
        </>
      )}
      {connected && (
        <>
          <span>{copy.connected}</span>
          <form className="flex items-center gap-1.5" onSubmit={query}>
            <select
              aria-label={copy.exchangeLabel}
              className="h-8 rounded-md border border-input bg-background px-1.5"
              value={exchange}
              onChange={(event) => setExchange(event.target.value)}
              disabled={working}
            >
              <option value="sh">{copy.shanghai}</option>
              <option value="sz">{copy.shenzhen}</option>
              <option value="bj">{copy.beijing}</option>
            </select>
            <Input
              aria-label={copy.codeLabel}
              aria-invalid={error === "HT_SYMBOL"}
              className="h-8 w-24 px-2"
              inputMode="numeric"
              placeholder={copy.codePlaceholder}
              value={code}
              onChange={(event) => setCode(event.target.value)}
              disabled={working}
            />
            <Button
              type="submit"
              size="sm"
              variant="secondary"
              disabled={working}
            >
              {working ? copy.loading : copy.submit}
            </Button>
          </form>
        </>
      )}
      {phase === "authorizing" && (
        <span role="status">{copy.authorizing}</span>
      )}
      {(working || connected) && (
        <Button size="sm" variant="ghost" onClick={() => void stop()}>
          {working ? copy.cancelDisconnect : copy.disconnect}
        </Button>
      )}
      {phase === "checking" && <span role="status">{copy.checking}</span>}
      {phase === "disconnecting" && (
        <span role="status">{copy.disconnecting}</span>
      )}
      {phase === "unavailable" && (
        <span>{copy.messages.HT_UNAVAILABLE}</span>
      )}
      {phase === "failed" && (
        <Button
          size="sm"
          variant="outline"
          onClick={() => {
            setError("");
            setPhase("checking");
            setAttempt((value) => value + 1);
          }}
        >
          {copy.recheck}
        </Button>
      )}
      {connected && last && (
        <span className="text-muted-foreground" role="status">
          {last.symbol} · {copy.dataDate} {last.date}
        </span>
      )}
      {error && (
        <span role="alert" className="text-destructive">
          {copy.messages[error] ?? copy.messages.HT_SERVICE}
        </span>
      )}
    </section>
  );
}
