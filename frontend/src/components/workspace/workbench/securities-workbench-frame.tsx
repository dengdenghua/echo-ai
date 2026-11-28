import { useContext, type ReactNode } from "react";

import type { SecurityMarketData } from "@/app/workspace/securities/market-data";
import { I18nContext } from "@/core/i18n/context";
import {
  isChineseLocale,
  resolveSecuritiesLocale,
} from "@/core/i18n/locales/securities";
import { currentActorScope } from "@/core/auth/api";
import { useOptionalAuth } from "@/providers/AuthProvider";
import { MarketKeyForm } from "./market-key-form";
import { OfficialMarketControls } from "./official-market-controls";
import { VoyagerPrivateApp } from "./voyager-private-app";

export function SecuritiesWorkbenchFrame({
  children,
  onOfficialDaily,
  initialView = "original",
}: {
  children: ReactNode;
  onOfficialDaily?: (data: SecurityMarketData) => boolean;
  initialView?: "original" | "analysis";
}) {
  const zh = isChineseLocale(
    resolveSecuritiesLocale(useContext(I18nContext)?.locale),
  );
  const auth = useOptionalAuth();
  if (initialView === "original") return <VoyagerPrivateApp zh={zh} />;
  return (
    <div className="flex size-full min-h-0 min-w-0 flex-1 flex-col">
      {onOfficialDaily && (
        <OfficialMarketControls
          zh={zh}
          onData={(data) => {
            if (!onOfficialDaily(data)) throw new Error("HT_VIEW");
          }}
        />
      )}
      {onOfficialDaily && !auth?.isLoading && (
        <MarketKeyForm
          key={currentActorScope(auth?.user)}
          zh={zh}
          onData={onOfficialDaily}
        />
      )}
      {children}
    </div>
  );
}
