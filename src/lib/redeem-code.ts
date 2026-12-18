export const REDEEM_CODE_STORAGE_KEY = "equiform_redeem_code";

export function normalizeRedeemCode(value: string): string {
  return value.trim().toUpperCase();
}

export function rememberRedeemCode(code: string): void {
  if (typeof window === "undefined") return;

  const normalized = normalizeRedeemCode(code);
  if (!normalized) return;

  window.localStorage.setItem(REDEEM_CODE_STORAGE_KEY, normalized);
}

export function readRememberedRedeemCode(): string {
  if (typeof window === "undefined") return "";

  return normalizeRedeemCode(
    window.localStorage.getItem(REDEEM_CODE_STORAGE_KEY) ?? "",
  );
}

export function forgetRedeemCode(): void {
  if (typeof window === "undefined") return;

  window.localStorage.removeItem(REDEEM_CODE_STORAGE_KEY);
}

export function redeemPath(code: string): string {
  const normalized = normalizeRedeemCode(code);
  if (!normalized) return "/redeem";

  return `/redeem?code=${encodeURIComponent(normalized)}`;
}

export function authPathForRedeem(
  mode: "login" | "signup",
  code: string,
): string {
  const params = new URLSearchParams({
    mode,
    next: "/redeem",
  });
  const normalized = normalizeRedeemCode(code);

  if (normalized) {
    params.set("redeem", normalized);
  }

  return `/auth?${params.toString()}`;
}

export function redeemAuthCallbackUrl(origin: string, code: string): string {
  const url = new URL("/auth/callback", origin);
  url.searchParams.set("next", "/redeem");

  const normalized = normalizeRedeemCode(code);
  if (normalized) {
    url.searchParams.set("redeem", normalized);
  }

  return url.toString();
}
