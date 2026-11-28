import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { securitiesCopyFromFlag } from "@/core/i18n/locales/securities";
import { readMarketFile, type SecurityMarketData } from "./market-data";

interface Props {
  zh: boolean;
  onClose: () => void;
  onImport: (records: SecurityMarketData[]) => Promise<void>;
}

function parseVolumeUnit(value: string): "shares" | "lots" | "" {
  return value === "shares" || value === "lots" ? value : "";
}

export function ImportDialog({ zh, onClose, onImport }: Props) {
  const copy = securitiesCopyFromFlag(zh).importDialog;
  const [files, setFiles] = useState<File[]>([]);
  const [symbol, setSymbol] = useState("");
  const [day, setDay] = useState("");
  const [volumeUnit, setVolumeUnit] = useState<"shares" | "lots" | "">("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy || !files.length) return;
    setBusy(true);
    setError("");
    try {
      const records: SecurityMarketData[] = [];
      for (const file of files) {
        records.push(
          ...(await readMarketFile(file, {
            symbol: symbol.trim() || undefined,
            date: day || undefined,
            volumeUnit: volumeUnit || undefined,
          })),
        );
      }
      await onImport(records);
      onClose();
    } catch (cause) {
      setError(
        cause instanceof Error ? cause.message : copy.importFailed,
      );
    } finally {
      setBusy(false);
    }
  }
  return (
    <Dialog
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <DialogContent showCloseButton={!busy}>
        <DialogTitle>{copy.title}</DialogTitle>
        <DialogDescription>{copy.description}</DialogDescription>
        <form className="grid gap-4 text-sm" onSubmit={submit}>
          <label className="grid gap-1.5">
            {copy.marketFiles}
            <input
              className="sd-input"
              type="file"
              accept=".csv,.tsv,.txt,text/plain,text/csv"
              multiple
              aria-required="true"
              onChange={(e) => setFiles(Array.from(e.target.files ?? []))}
            />
          </label>
          <label className="grid gap-1.5">
            {copy.symbolLabel}
            <input
              className="sd-input"
              value={symbol}
              onChange={(e) => setSymbol(e.target.value)}
              placeholder="sh600000"
            />
          </label>
          <label className="grid gap-1.5">
            {copy.tradingDate}
            <input
              className="sd-input"
              type="date"
              value={day}
              onChange={(e) => setDay(e.target.value)}
            />
          </label>
          <label className="grid gap-1.5">
            {copy.volumeUnit}
            <select
              className="sd-input"
              value={volumeUnit}
              onChange={(e) => setVolumeUnit(parseVolumeUnit(e.target.value))}
            >
              <option value="">{copy.explicitOnly}</option>
              <option value="shares">{copy.shares}</option>
              <option value="lots">{copy.lots}</option>
            </select>
          </label>
          {error && (
            <p role="alert" className="text-destructive">
              {error}
            </p>
          )}
          <Button type="submit" disabled={!files.length || busy}>
            {busy ? copy.importing : copy.submit}
          </Button>
        </form>
      </DialogContent>
    </Dialog>
  );
}
