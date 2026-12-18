"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";

import AppHamburgerMenu from "@/components/AppHamburgerMenu";
import {
  EMPTY_GIFT_CARD_QUANTITIES,
  formatGiftCardOrderSummary,
  GIFT_CARD_DESIGNS,
  GIFT_CARD_MAX_QUANTITY,
  GIFT_CARD_MESSAGE_MAX_LENGTH,
  GIFT_CARD_MIN_ITEM_QUANTITY,
  GIFT_CARD_PRODUCT_OPTIONS,
  giftCardQuantityTotal,
  type GiftCardDesign,
  type GiftCardProductId,
  type GiftCardQuantities,
} from "@/lib/stripe/gift-cards";
import { formatPaymentError } from "@/lib/user-facing-errors";

const DEFAULT_GIFT_CARD_DESIGN: GiftCardDesign = GIFT_CARD_DESIGNS[0].name;

export default function GiftCardsPage() {
  const router = useRouter();
  const [quantities, setQuantities] = useState<GiftCardQuantities>(
    EMPTY_GIFT_CARD_QUANTITIES,
  );
  const [design, setDesign] = useState<GiftCardDesign>(DEFAULT_GIFT_CARD_DESIGN);
  const [recipientName, setRecipientName] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [fromName, setFromName] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const selectedCount = giftCardQuantityTotal(quantities);

  function changeQuantity(productId: GiftCardProductId, delta: number) {
    setQuantities((current) => {
      const next = Math.min(
        GIFT_CARD_MAX_QUANTITY,
        Math.max(GIFT_CARD_MIN_ITEM_QUANTITY, current[productId] + delta),
      );

      return { ...current, [productId]: next };
    });
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setError(null);

    if (selectedCount < 1) {
      setError("Please choose at least one report.");
      return;
    }

    setLoading(true);

    try {
      const response = await fetch("/api/gift-cards/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          quantities,
          design,
          recipient_name: recipientName.trim(),
          recipient_email: recipientEmail.trim(),
          from_name: fromName.trim(),
          message: message.trim(),
        }),
      });

      const data = (await response.json()) as { url?: string; error?: string };

      if (!response.ok || !data.url) {
        throw new Error(data.error || "Checkout failed");
      }

      window.location.href = data.url;
    } catch (err) {
      setError(formatPaymentError(err));
      setLoading(false);
    }
  }

  return (
    <div className="min-h-screen bg-black text-zinc-100">
      <AppHamburgerMenu />
      <button
        type="button"
        onClick={() => router.back()}
        className="px-6 pt-6 text-sm font-medium text-accent transition hover:text-accent-hover"
      >
        ← Back
      </button>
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
          <h1 className="text-2xl font-semibold text-white">Gift Cards</h1>
          <p className="mt-2 text-sm text-zinc-400">
            Give an EquiForm report credit. Checkout collects your email, and
            the gift card is sent to the recipient.
          </p>
        </div>

        <form
          onSubmit={(event) => void handleSubmit(event)}
          className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4 sm:p-6"
        >
          <div className="space-y-4">
            <fieldset>
              <legend className="mb-2 text-xs font-medium text-zinc-400">
                Reports
              </legend>
              <div className="space-y-2">
                {GIFT_CARD_PRODUCT_OPTIONS.map((option) => {
                  const quantity = quantities[option.id];

                  return (
                    <div
                      key={option.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2"
                    >
                      <div className="min-w-0">
                        <p className="text-sm font-medium text-white">
                          {option.priceDisplay} {option.name}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1">
                        <button
                          type="button"
                          aria-label={`Decrease ${option.name} quantity`}
                          disabled={quantity <= GIFT_CARD_MIN_ITEM_QUANTITY}
                          onClick={() => changeQuantity(option.id, -1)}
                          className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-700 text-lg text-white transition hover:border-accent disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          −
                        </button>
                        <span
                          className="w-8 text-center text-sm font-semibold text-white"
                          aria-live="polite"
                        >
                          {quantity}
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase ${option.name} quantity`}
                          disabled={quantity >= GIFT_CARD_MAX_QUANTITY}
                          onClick={() => changeQuantity(option.id, 1)}
                          className="flex h-10 w-10 items-center justify-center rounded-lg border border-zinc-700 text-lg text-white transition hover:border-accent disabled:cursor-not-allowed disabled:opacity-40"
                        >
                          +
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </fieldset>
            <p className="text-sm font-semibold text-white" aria-live="polite">
              {formatGiftCardOrderSummary(quantities)}
            </p>

            <fieldset>
              <legend className="mb-2 text-xs font-medium text-zinc-400">
                Design
              </legend>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {GIFT_CARD_DESIGNS.map((option) => {
                  const selected = design === option.name;

                  return (
                    <button
                      key={option.name}
                      type="button"
                      aria-pressed={selected}
                      onClick={() => setDesign(option.name)}
                      className={`overflow-hidden rounded-lg border-2 bg-zinc-950 text-left transition focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                        selected
                          ? "border-accent ring-2 ring-accent/50"
                          : "border-zinc-700 active:border-zinc-500"
                      }`}
                    >
                      <Image
                        src={option.imagePath}
                        alt={`${option.label} gift card`}
                        width={1536}
                        height={1024}
                        sizes="(max-width: 640px) calc(100vw - 3rem), 15rem"
                        loading="lazy"
                        className="h-auto w-full"
                      />
                      <span className="flex items-center justify-between gap-2 px-3 py-2 text-sm font-medium text-white">
                        <span>{option.label}</span>
                        {selected ? (
                          <span className="text-xs font-semibold text-accent">
                            Selected
                          </span>
                        ) : null}
                      </span>
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div>
              <label
                htmlFor="gift-card-recipient-name"
                className="mb-2 block text-xs font-medium text-zinc-400"
              >
                Recipient name
              </label>
              <input
                id="gift-card-recipient-name"
                type="text"
                value={recipientName}
                onChange={(event) => setRecipientName(event.target.value)}
                required
                maxLength={100}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="gift-card-recipient-email"
                className="mb-2 block text-xs font-medium text-zinc-400"
              >
                Recipient email
              </label>
              <input
                id="gift-card-recipient-email"
                type="email"
                value={recipientEmail}
                onChange={(event) => setRecipientEmail(event.target.value)}
                required
                autoComplete="email"
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="gift-card-from-name"
                className="mb-2 block text-xs font-medium text-zinc-400"
              >
                Your name
              </label>
              <input
                id="gift-card-from-name"
                type="text"
                value={fromName}
                onChange={(event) => setFromName(event.target.value)}
                required
                maxLength={100}
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-accent focus:outline-none"
              />
            </div>

            <div>
              <label
                htmlFor="gift-card-message"
                className="mb-2 block text-xs font-medium text-zinc-400"
              >
                Message
              </label>
              <textarea
                id="gift-card-message"
                value={message}
                onChange={(event) => setMessage(event.target.value)}
                rows={5}
                maxLength={GIFT_CARD_MESSAGE_MAX_LENGTH}
                className="w-full resize-y rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-accent focus:outline-none"
              />
            </div>
          </div>

          {error ? (
            <p className="mt-4 text-sm text-red-400" role="alert">
              {error}
            </p>
          ) : null}

          <button
            type="submit"
            disabled={loading || selectedCount < 1}
            className="mt-6 w-full rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-white transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? "Redirecting to checkout…" : "Continue to checkout"}
          </button>
        </form>
      </main>
    </div>
  );
}
