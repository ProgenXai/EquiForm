"use client";

import Image from "next/image";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState, useSyncExternalStore } from "react";

import AppHamburgerMenu from "@/components/AppHamburgerMenu";
import {
  authPathForRedeem,
  forgetRedeemCode,
  normalizeRedeemCode,
  readRememberedRedeemCode,
  rememberRedeemCode,
} from "@/lib/redeem-code";
import { createClient } from "@/lib/supabase/client";
import { USER_FACING } from "@/lib/user-facing-errors";

function RedeemPageContent() {
  const searchParams = useSearchParams();
  const queryCode = normalizeRedeemCode(searchParams.get("code") ?? "");
  const rememberedCode = useSyncExternalStore(
    () => () => {},
    readRememberedRedeemCode,
    () => "",
  );
  const [draftCode, setDraftCode] = useState<string | null>(null);
  const code = draftCode ?? (queryCode || rememberedCode);
  const [loggedIn, setLoggedIn] = useState(false);
  const [authReady, setAuthReady] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  useEffect(() => {
    if (queryCode) {
      rememberRedeemCode(queryCode);
    }
  }, [queryCode]);

  useEffect(() => {
    const supabase = createClient();

    async function loadSession() {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      setLoggedIn(Boolean(session?.user));
      setAuthReady(true);
    }

    void loadSession();

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      setLoggedIn(Boolean(session?.user));
      setAuthReady(true);
    });

    return () => {
      subscription.unsubscribe();
    };
  }, []);

  function rememberCurrentCode() {
    rememberRedeemCode(code);
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    const normalized = normalizeRedeemCode(code);
    setDraftCode(normalized);
    rememberRedeemCode(normalized);

    if (!loggedIn) {
      setError("Sign up or log in to redeem this code.");
      return;
    }

    setLoading(true);

    try {
      const supabase = createClient();
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        setLoggedIn(false);
        setError("Sign up or log in to redeem this code.");
        return;
      }

      const response = await fetch("/api/gift-cards/redeem", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ code: normalized }),
      });

      const data = (await response.json()) as { message?: string; error?: string };

      if (!response.ok) {
        throw new Error(data.error || USER_FACING.generic);
      }

      forgetRedeemCode();
      setSuccessMessage(data.message || "Code redeemed.");
    } catch (err) {
      setError(err instanceof Error ? err.message : USER_FACING.generic);
    } finally {
      setLoading(false);
    }
  }

  const signUpHref = authPathForRedeem("signup", code);
  const logInHref = authPathForRedeem("login", code);

  return (
    <div className="min-h-screen bg-black text-zinc-100">
      <AppHamburgerMenu />
      <header className="border-b border-zinc-800 bg-black px-6 py-4 text-center sm:py-8">
        <div className="flex justify-center">
          <Image
            src="/equiform-logo.png"
            alt="EquiForm"
            width={300}
            height={300}
            priority
            className="h-52 w-52 object-contain sm:h-[300px] sm:w-[300px]"
          />
        </div>
        <p className="mt-2 text-sm text-zinc-400">
          The most advanced AI equine conformation analysis available
        </p>
      </header>

      <main className="mx-auto max-w-lg px-4 py-10">
        <div className="mb-8 text-center">
          <h1 className="text-2xl font-semibold text-white">Redeem a code</h1>
          <p className="mt-2 text-sm text-zinc-400">
            Enter a gift card or coupon code to add report credits to your
            account.
          </p>
        </div>

        {successMessage ? (
          <div
            className="rounded-xl border border-accent/40 bg-accent/10 px-6 py-8 text-center"
            role="status"
          >
            <p className="text-base font-medium text-white">{successMessage}</p>
            <Link
              href="/analyze"
              className="mt-6 inline-block w-full rounded-lg bg-accent px-6 py-3 text-sm font-semibold text-white transition hover:bg-accent-hover sm:w-auto"
            >
              Start an analysis
            </Link>
          </div>
        ) : (
          <form
            onSubmit={(event) => void handleSubmit(event)}
            className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 sm:p-6"
          >
            <label
              htmlFor="redeem-code"
              className="mb-2 block text-xs font-medium text-zinc-400"
            >
              Gift card or coupon code
            </label>
            <input
              id="redeem-code"
              type="text"
              value={code}
              onChange={(event) => {
                setDraftCode(event.target.value);
                if (error) setError(null);
              }}
              onBlur={rememberCurrentCode}
              autoCapitalize="characters"
              autoCorrect="off"
              spellCheck={false}
              required
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-3 text-base text-zinc-100 focus:border-accent focus:outline-none"
            />

            {authReady && !loggedIn ? (
              <div className="mt-4 rounded-lg border border-zinc-700 bg-zinc-950 px-4 py-4">
                <p className="text-sm leading-relaxed text-zinc-200">
                  Sign up or log in to redeem this code. Your code stays with
                  you through sign up, log in, and email confirmation.
                </p>
                <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <Link
                    href={signUpHref}
                    onClick={rememberCurrentCode}
                    className="rounded-lg bg-accent px-4 py-3 text-center text-sm font-semibold text-white transition hover:bg-accent-hover"
                  >
                    Sign up
                  </Link>
                  <Link
                    href={logInHref}
                    onClick={rememberCurrentCode}
                    className="rounded-lg border border-accent px-4 py-3 text-center text-sm font-semibold text-accent transition hover:bg-accent/10"
                  >
                    Log in
                  </Link>
                </div>
              </div>
            ) : null}

            {error ? (
              <p className="mt-4 text-sm text-red-400" role="alert">
                {error}
              </p>
            ) : null}

            <button
              type="submit"
              disabled={loading || !authReady}
              className="mt-6 w-full rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-white transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
            >
              {loading ? "Redeeming…" : "Redeem"}
            </button>
          </form>
        )}
      </main>
    </div>
  );
}

export default function RedeemPage() {
  return (
    <Suspense
      fallback={
        <div className="flex min-h-screen items-center justify-center bg-black text-zinc-400">
          Loading…
        </div>
      }
    >
      <RedeemPageContent />
    </Suspense>
  );
}
