import { useEffect, useRef, useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import type { SecurityMarketData } from "@/app/workspace/securities/market-data";
import { securitiesCopyFromFlag } from "@/core/i18n/locales/securities";
import { fetchHithinkDaily } from "@/core/workbench/hithink-web-market";

export function MarketKeyForm({
  zh,
  onData,
}: {
  zh: boolean;
  onData: (data: SecurityMarketData) => boolean;
}) {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [last, setLast] = useState("");
  const keyField = useRef<HTMLInputElement>(null);
  const active = useRef<AbortController | null>(null);
  const copy = securitiesCopyFromFlag(zh).marketKeyForm;

  useEffect(() => {
    const clear = () => {
      active.current?.abort();
      active.current = null;
      if (keyField.current) keyField.current.value = "";
    };
    const hide = () => {
      clear();
      setOpen(false);
      setBusy(false);
      setError("");
      setLast("");
    };
    window.addEventListener("pagehide", hide);
    return () => {
      window.removeEventListener("pagehide", hide);
      clear();
    };
  }, []);

  function toggle() {
    active.current?.abort();
    active.current = null;
    setBusy(false);
    setLast("");
    setError("");
    setOpen(!open);
  }

  async function query(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (active.current || !keyField.current) return;
    const form = new FormData(event.currentTarget);
    const symbol =
      String(form.get("exchange")) + String(form.get("code")).trim();
    const key = keyField.current.value.trim();
    if (!key || !/^(sh|sz|bj)\d{6}$/.test(symbol)) return;
    const controller = new AbortController();
    active.current = controller;
    const timer = window.setTimeout(() => controller.abort("timeout"), 20000);
    setBusy(true);
    setError("");
    setLast("");
    try {
      const data = await fetchHithinkDaily(key, symbol, controller.signal);
      if (active.current !== controller || controller.signal.aborted) return;
      if (!onData(data)) throw new Error("HT_VIEW");
      setLast(
        symbol.slice(2) +
          "." +
          symbol.slice(0, 2).toUpperCase() +
          " · " +
          data.asOf,
      );
    } catch (cause) {
      if (active.current !== controller) return;
      const code =
        controller.signal.reason === "timeout"
          ? "HT_TIMEOUT"
          : cause instanceof Error
            ? cause.message.split(" ")[0] || "HT_SERVICE"
            : "HT_SERVICE";
      if (code === "HT_AUTH_REQUIRED" && keyField.current)
        keyField.current.value = "";
      setError(copy.errors[code] ?? copy.errors.HT_SERVICE ?? "");
    } finally {
      window.clearTimeout(timer);
      if (active.current === controller) {
        active.current = null;
        setBusy(false);
      }
    }
  }

  return (
    <section
      className="shrink-0 border-b border-border px-3 py-1 text-xs"
      aria-label={copy.sectionAria}
    >
      <div className="flex flex-wrap items-center gap-2">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          onClick={toggle}
          aria-expanded={open}
        >
          {open ? copy.closeClearKey : copy.openKeyButton}
        </Button>
        {open && (
          <a
            href="https://fuyao.aicubes.cn/admin/"
            target="_blank"
            rel="noreferrer"
            className="underline underline-offset-2"
          >
            {copy.getKeyLink}
          </a>
        )}
      </div>
      {open && (
        <form
          onSubmit={query}
          autoComplete="off"
          className="flex flex-wrap items-end gap-2 py-1.5"
        >
          <label className="grid gap-1">
            {copy.apiKeyLabel}
            <Input
              ref={keyField}
              type="password"
              autoComplete="off"
              spellCheck={false}
              required
              maxLength={2048}
              disabled={busy}
              className="h-8 w-52"
            />
          </label>
          <label className="grid gap-1">
            {copy.exchangeLabel}
            <select
              name="exchange"
              disabled={busy}
              className="h-8 rounded-md border border-input bg-background px-2"
            >
              <option value="sh">{copy.shanghai}</option>
              <option value="sz">{copy.shenzhen}</option>
              <option value="bj">{copy.beijing}</option>
            </select>
          </label>
          <label className="grid gap-1">
            {copy.codeLabel}
            <Input
              name="code"
              type="text"
              inputMode="numeric"
              pattern="[0-9]{6}"
              maxLength={6}
              required
              placeholder={copy.codePlaceholder}
              disabled={busy}
              className="h-8 w-24"
            />
          </label>
          <Button type="submit" size="sm" disabled={busy}>
            {busy ? copy.loading : copy.submit}
          </Button>
          {last && <span role="status">{last}</span>}
          {error && <span role="alert">{error}</span>}
        </form>
      )}
    </section>
  );
}
