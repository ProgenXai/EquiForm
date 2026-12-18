import { NextResponse } from "next/server";
import Stripe from "stripe";

import {
  findGiftCardProduct,
  GIFT_CARD_MESSAGE_MAX_LENGTH,
  GIFT_CARD_NAME_MAX_LENGTH,
  isGiftCardDesign,
  isValidGiftCardEmail,
  parseGiftCardQuantity,
} from "@/lib/stripe/gift-cards";
import { USER_FACING } from "@/lib/user-facing-errors";

export const runtime = "nodejs";

type CheckoutBody = {
  product?: unknown;
  quantity?: unknown;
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

  const productId = asTrimmedString(body.product);
  const design = asTrimmedString(body.design);
  const recipientName = asTrimmedString(body.recipient_name);
  const recipientEmail = asTrimmedString(body.recipient_email).toLowerCase();
  const fromName = asTrimmedString(body.from_name);
  const message = asTrimmedString(body.message);

  const product = findGiftCardProduct(productId);
  const quantity = parseGiftCardQuantity(body.quantity);

  if (!product) {
    return NextResponse.json(
      { error: "Please choose a gift card amount." },
      { status: 400 },
    );
  }

  if (quantity === null) {
    return NextResponse.json(
      { error: "Please choose a quantity from 1 to 10." },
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

    const session = await stripe.checkout.sessions.create({
      mode: "payment",
      line_items: [
        {
          price_data: {
            currency: "usd",
            unit_amount: product.amountCents,
            product_data: {
              name: `EquiForm Gift Card: ${quantity} x ${product.name}`,
            },
          },
          quantity,
        },
      ],
      metadata: {
        kind: "gift_card",
        product: product.id,
        quantity: String(quantity),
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
