import Image from "next/image";
import Link from "next/link";

import AppHamburgerMenu from "@/components/AppHamburgerMenu";

export default function GiftCardThanksPage() {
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
        <div
          className="rounded-xl border border-accent/40 bg-accent/10 px-6 py-8 text-center"
          role="status"
        >
          <h1 className="text-2xl font-semibold text-white">Thank you</h1>
          <p className="mt-3 text-sm text-zinc-300">
            The gift card will be emailed to the recipient shortly.
          </p>
          <Link
            href="/gift-cards"
            className="mt-6 inline-block rounded-lg bg-accent px-6 py-3 text-sm font-semibold text-white transition hover:bg-accent-hover"
          >
            Buy another gift card
          </Link>
        </div>
      </main>
    </div>
  );
}
