import {
  enUS,
  settingsPagesCopy,
} from "@/core/i18n/locales/settings-pages";

/**
 * Localized About content. Stored in ``core/i18n/locales/settings-pages`` so
 * Vite does not need a raw markdown loader and the settings page never falls
 * back to English merely because the surrounding UI uses another supported locale.
 */
export function getAboutMarkdown(locale?: string | null): string {
  return settingsPagesCopy(locale || "en-US").aboutMarkdown;
}

// Kept for callers outside the settings page that still expect the original
// English constant.
export const aboutMarkdown = enUS.aboutMarkdown;
