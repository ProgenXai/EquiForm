"use client";

import { useEffect, useState } from "react";

import {
  GIFT_CARD_DESIGNS,
  type GiftCardDesign,
} from "@/lib/stripe/gift-cards";

const DEFAULT_DESIGN: GiftCardDesign = GIFT_CARD_DESIGNS[0].name;
const DEFAULT_FROM_NAME = "Roni";
const NO_CODES_MESSAGE = "No giveaway codes are left.";

type GiveawayPrize = {
  code: string;
  label: string;
  totalDollars: number;
};

export default function SendGiftCardForm() {
  const [winnerName, setWinnerName] = useState("");
  const [winnerEmail, setWinnerEmail] = useState("");
  const [prizeCode, setPrizeCode] = useState("");
  const [prizes, setPrizes] = useState<GiveawayPrize[] | null>(null);
  const [design, setDesign] = useState<GiftCardDesign>(DEFAULT_DESIGN);
  const [fromName, setFromName] = useState(DEFAULT_FROM_NAME);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentEmail, setSentEmail] = useState<string | null>(null);
  const [sentCode, setSentCode] = useState<string | null>(null);
  const formDisabled = prizes !== null && prizes.length === 0;

  function applyPrizes(nextPrizes: GiveawayPrize[]) {
    setPrizes(nextPrizes);
    setPrizeCode((current) =>
      nextPrizes.some((prize) => prize.code === current)
        ? current
        : (nextPrizes[0]?.code ?? ""),
    );
  }

  async function loadPrizes() {
    const response = await fetch("/api/admin/send-gift-card");
    const data = (await response.json()) as {
      prizes?: GiveawayPrize[];
      error?: string;
    };

    if (!response.ok || !data.prizes) {
      throw new Error(data.error || "Could not load giveaway codes.");
    }

    applyPrizes(data.prizes);
  }

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const response = await fetch("/api/admin/send-gift-card");
        const data = (await response.json()) as {
          prizes?: GiveawayPrize[];
          error?: string;
        };

        if (!response.ok || !data.prizes) {
          throw new Error(data.error || "Could not load giveaway codes.");
        }

        if (!cancelled) {
          setPrizes(data.prizes);
          setPrizeCode(data.prizes[0]?.code ?? "");
        }
      } catch (loadError) {
        if (!cancelled) {
          setError(
            loadError instanceof Error
              ? loadError.message
              : "Could not load giveaway codes.",
          );
        }
      }
    }

    void load();

    return () => {
      cancelled = true;
    };
  }, []);

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setSentEmail(null);
    setSentCode(null);
    setLoading(true);

    try {
      const response = await fetch("/api/admin/send-gift-card", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          winner_name: winnerName.trim(),
          winner_email: winnerEmail.trim(),
          code: prizeCode,
          design,
          from_name: fromName.trim(),
        }),
      });
      const data = (await response.json()) as {
        email?: string;
        code?: string;
        prizes?: GiveawayPrize[] | null;
        error?: string;
      };

      if (data.prizes) {
        applyPrizes(data.prizes);
      }

      if (!response.ok || !data.email || !data.code) {
        if (!data.prizes) {
          await loadPrizes().catch(() => undefined);
        }
        throw new Error(data.error || "Could not send the gift card.");
      }

      setSentEmail(data.email);
      setSentCode(data.code);
      setWinnerName("");
      setWinnerEmail("");
      setDesign(DEFAULT_DESIGN);
      setFromName(DEFAULT_FROM_NAME);
      if (!data.prizes) {
        await loadPrizes();
      }
    } catch (submitError) {
      setError(
        submitError instanceof Error
          ? submitError.message
          : "Could not send the gift card.",
      );
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-zinc-950 px-4 py-10 text-zinc-100">
      <div className="mx-auto w-full max-w-lg">
        <h1 className="text-lg font-semibold">Send a giveaway gift card</h1>
        {formDisabled ? (
          <p className="mt-4 text-sm text-zinc-100" role="status">
            {NO_CODES_MESSAGE}
          </p>
        ) : null}
        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="winner-name"
              className="mb-1 block text-xs font-medium text-zinc-400"
            >
              Winner name
            </label>
            <input
              id="winner-name"
              type="text"
              value={winnerName}
              onChange={(event) => setWinnerName(event.target.value)}
              required
              disabled={formDisabled || loading}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-3 text-base text-zinc-100 focus:border-accent focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            />
          </div>
          <div>
            <label
              htmlFor="winner-email"
              className="mb-1 block text-xs font-medium text-zinc-400"
            >
              Winner email
            </label>
            <input
              id="winner-email"
              type="email"
              value={winnerEmail}
              onChange={(event) => setWinnerEmail(event.target.value)}
              required
              disabled={formDisabled || loading}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-3 text-base text-zinc-100 focus:border-accent focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            />
          </div>
          <div>
            <label
              htmlFor="giveaway-prize"
              className="mb-1 block text-xs font-medium text-zinc-400"
            >
              Prize
            </label>
            <select
              id="giveaway-prize"
              value={prizeCode}
              onChange={(event) => setPrizeCode(event.target.value)}
              required
              disabled={formDisabled || loading || prizes === null}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-3 text-base text-zinc-100 focus:border-accent focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            >
              {(prizes ?? []).map((prize) => (
                <option key={prize.code} value={prize.code}>
                  {prize.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="giveaway-occasion"
              className="mb-1 block text-xs font-medium text-zinc-400"
            >
              Occasion
            </label>
            <select
              id="giveaway-occasion"
              value={design}
              onChange={(event) =>
                setDesign(event.target.value as GiftCardDesign)
              }
              disabled={formDisabled || loading}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-3 text-base text-zinc-100 focus:border-accent focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            >
              {GIFT_CARD_DESIGNS.map((option) => (
                <option key={option.name} value={option.name}>
                  {option.label}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              htmlFor="giveaway-from-name"
              className="mb-1 block text-xs font-medium text-zinc-400"
            >
              From name
            </label>
            <input
              id="giveaway-from-name"
              type="text"
              value={fromName}
              onChange={(event) => setFromName(event.target.value)}
              required
              disabled={formDisabled || loading}
              className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-3 text-base text-zinc-100 focus:border-accent focus:outline-none disabled:cursor-not-allowed disabled:opacity-60"
            />
          </div>
          <button
            type="submit"
            disabled={formDisabled || loading || !prizeCode}
            className="w-full rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-black transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {loading ? "Sending…" : "Send gift card"}
          </button>
        </form>
        <p className="mt-4 text-sm text-zinc-400">
          {prizes === null
            ? "Counting giveaway codes…"
            : `${prizes.length} giveaway codes left`}
        </p>
        {sentEmail && sentCode ? (
          <div className="mt-3 text-sm text-zinc-100" role="status">
            <p>Sent to {sentEmail}</p>
            <p className="mt-1">{sentCode}</p>
          </div>
        ) : null}
        {error ? (
          <p className="mt-3 text-sm text-red-400" role="alert">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
