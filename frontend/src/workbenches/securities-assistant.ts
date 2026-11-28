/** Ask the embedding Echo shell to open its assistant with a user-selected question. */
export function requestSecuritiesAssistant(prompt: string): boolean {
  const text = prompt.trim();
  if (!text || text.length > 2000 || window.parent === window) return false;
  const requested = new URLSearchParams(window.location.search).get("echo_host_origin");
  try {
    const origin = document.referrer ? new URL(document.referrer).origin : window.location.origin;
    if (!origin || origin === "null" || (requested && origin !== requested)) return false;
    window.parent.postMessage({ type: "echo.securities.open-assistant", prompt: text }, origin);
    return true;
  } catch {
    return false;
  }
}
