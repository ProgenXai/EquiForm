import { NextResponse } from "next/server";
import Stripe from "stripe";

import {
  GIFT_CARD_MESSAGE_MAX_LENGTH,
  GIFT_CARD_NAME_MAX_LENGTH,
  GIFT_CARD_PRODUCT_IDS,
  GIFT_CARD_PRODUCTS,
  isGiftCardDesign,
  isValidGiftCardEmail,
  parseGiftCardQuantities,
} from "@/lib/stripe/gift-cards";
import { USER_FACING } from "@/lib/user-facing-errors";

export const runtime = "nodejs";

type CheckoutBody = {
  quantities?: unknown;
  design?: unknown;
  recipient_name?: unknown;
  recipient_email?: unknown;
  from_name?: unknown;
  message?: unknown;
};

function asTrimmedString(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export async function POST(request: Request) {
  const secretKey = process.env.STRIPE_SECRET_KEY?.trim();
  const appUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();

  if (!secretKey) {
    return NextResponse.json({ error: USER_FACING.payment }, { status: 500 });
  }

  if (!appUrl) {
    return NextResponse.json({ error: USER_FACING.payment }, { status: 500 });
  }

  let body: CheckoutBody;

  try {
    body = (await request.json()) as CheckoutBody;
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const design = asTrimmedString(body.design);
  const recipientName = asTrimmedString(body.recipient_name);
  const recipientEmail = asTrimmedString(body.recipient_email).toLowerCase();
  const fromName = asTrimmedString(body.from_name);
  const message = asTrimmedString(body.message);
  const quantities = parseGiftCardQuantities(body.quantities);

  if (!quantities) {
    return NextResponse.json(
      {
        error:
          "Please choose a quantity from 0 to 10 for each report, with at least one report selected.",
      },
      { status: 400 },
    );
  }

  if (!isGiftCardDesign(design)) {
    return NextResponse.json(
      { error: "Please choose a gift card design." },
      { status: 400 },
    );
  }

  if (!recipientName || recipientName.length > GIFT_CARD_NAME_MAX_LENGTH) {
    return NextResponse.json(
      { error: "Recipient name is required." },
      { status: 400 },
    );
  }

  if (!isValidGiftCardEmail(recipientEmail)) {
    return NextResponse.json(
      { error: "A valid recipient email is required." },
      { status: 400 },
    );
  }

  if (!fromName || fromName.length > GIFT_CARD_NAME_MAX_LENGTH) {
    return NextResponse.json(
      { error: "Your name is required." },
      { status: 400 },
    );
  }

  if (message.length > GIFT_CARD_MESSAGE_MAX_LENGTH) {
    return NextResponse.json(
      { error: "Message is too long." },
      { status: 400 },
    );
  }

  try {
    const stripe = new Stripe(secretKey);
    const lineItems = GIFT_CARD_PRODUCT_IDS.filter(
      (productId) => quantities[productId] > 0,
    ).map((productId) => {
      const product = GIFT_CARD_PRODUCTS[productId];

      return {
        price_data: {
          currency: "usd",
          unit_amount: product.amountCents,
          product_data: {
            name: `EquiForm Gift Card: ${product.name}`,
          },
        },
        quantity: quantities[productId],
      };
    });

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: lineItems,
      metadata: {
        kind: "gift_card",
        single_view: String(quantities.single_view),
        single_view_3d: String(quantities.single_view_3d),
        full_report: String(quantities.full_report),
        full_report_3d: String(quantities.full_report_3d),
        design,
        recipient_name: recipientName,
        recipient_email: recipientEmail,
        from_name: fromName,
        message,
      },
      success_url: `${appUrl}/gift-cards/thanks`,
      cancel_url: `${appUrl}/gift-cards`,
    });

    if (!session.url) {
      return NextResponse.json({ error: USER_FACING.payment }, { status: 500 });
    }

    return NextResponse.json({ url: session.url });
  } catch (error) {
    console.error("[gift-cards/checkout] failed:", error);
    return NextResponse.json({ error: USER_FACING.payment }, { status: 500 });
  }
}
