"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useState } from "react";

import AppHamburgerMenu from "@/components/AppHamburgerMenu";
import {
  GIFT_CARD_DESIGNS,
  GIFT_CARD_MESSAGE_MAX_LENGTH,
  GIFT_CARD_PRODUCT_OPTIONS,
  type GiftCardDesign,
  type GiftCardProductId,
} from "@/lib/stripe/gift-cards";
import { formatPaymentError } from "@/lib/user-facing-errors";

const DESIGN_LABELS: Record<GiftCardDesign, string> = {
  christmas: "Christmas",
  valentines: "Valentines",
  birthday: "Birthday",
  general: "General",
};

export default function GiftCardsPage() {
  const router = useRouter();
  const [product, setProduct] = useState<GiftCardProductId>("single_view");
  const [design, setDesign] = useState<GiftCardDesign>("general");
  const [recipientName, setRecipientName] = useState("");
  const [recipientEmail, setRecipientEmail] = useState("");
  const [fromName, setFromName] = useState("");
  const [message, setMessage] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const response = await fetch("/api/gift-cards/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          product,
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
          className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-6"
        >
          <div className="space-y-4">
            <div>
              <label
                htmlFor="gift-card-amount"
                className="mb-2 block text-xs font-medium text-zinc-400"
              >
                Gift card amount
              </label>
              <select
                id="gift-card-amount"
                value={product}
                onChange={(event) =>
                  setProduct(event.target.value as GiftCardProductId)
                }
                required
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-accent focus:outline-none"
              >
                {GIFT_CARD_PRODUCT_OPTIONS.map((option) => (
                  <option key={option.id} value={option.id}>
                    {option.priceDisplay} {option.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="gift-card-design"
                className="mb-2 block text-xs font-medium text-zinc-400"
              >
                Design
              </label>
              <select
                id="gift-card-design"
                value={design}
                onChange={(event) =>
                  setDesign(event.target.value as GiftCardDesign)
                }
                required
                className="w-full rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-accent focus:outline-none"
              >
                {GIFT_CARD_DESIGNS.map((option) => (
                  <option key={option} value={option}>
                    {DESIGN_LABELS[option]}
                  </option>
                ))}
              </select>
            </div>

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
            disabled={loading}
            className="mt-6 w-full rounded-lg bg-accent px-4 py-3 text-sm font-semibold text-white transition hover:bg-accent-hover disabled:cursor-not-allowed disabled:opacity-40"
          >
            {loading ? "Redirecting to checkout…" : "Continue to checkout"}
          </button>
        </form>
      </main>
    </div>
  );
}
