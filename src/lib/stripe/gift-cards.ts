export type GiftCardDesignOption = {
  name: string;
  label: string;
  imagePath: string;
};

export const GIFT_CARD_DESIGNS = [
  {
    name: "christmas",
    label: "Christmas",
    imagePath: "/gift-cards/christmas.png",
  },
] as const satisfies readonly GiftCardDesignOption[];

export type GiftCardDesign = (typeof GIFT_CARD_DESIGNS)[number]["name"];

export const GIFT_CARD_PRODUCT_IDS = [
  "single_view",
  "single_view_3d",
  "full_report",
  "full_report_3d",
] as const;

export type GiftCardProductId = (typeof GIFT_CARD_PRODUCT_IDS)[number];

export type GiftCardCreditColumn = GiftCardProductId;

export type GiftCardProduct = {
  id: GiftCardProductId;
  name: string;
  amountCents: number;
  priceDisplay: string;
  creditColumn: GiftCardCreditColumn;
};

export const GIFT_CARD_PRODUCTS: Record<GiftCardProductId, GiftCardProduct> = {
  single_view: {
    id: "single_view",
    name: "Single View",
    amountCents: 1000,
    priceDisplay: "$10",
    creditColumn: "single_view",
  },
  single_view_3d: {
    id: "single_view_3d",
    name: "Single View with 3D",
    amountCents: 1400,
    priceDisplay: "$14",
    creditColumn: "single_view_3d",
  },
  full_report: {
    id: "full_report",
    name: "Four-View",
    amountCents: 1800,
    priceDisplay: "$18",
    creditColumn: "full_report",
  },
  full_report_3d: {
    id: "full_report_3d",
    name: "Four-View with 3D",
    amountCents: 2400,
    priceDisplay: "$24",
    creditColumn: "full_report_3d",
  },
};

export const GIFT_CARD_PRODUCT_OPTIONS = GIFT_CARD_PRODUCT_IDS.map(
  (id) => GIFT_CARD_PRODUCTS[id],
);

const GIFT_CODE_ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";

export const GIFT_CARD_MIN_QUANTITY = 1;
export const GIFT_CARD_MAX_QUANTITY = 10;
export const GIFT_CARD_NAME_MAX_LENGTH = 100;
export const GIFT_CARD_EMAIL_MAX_LENGTH = 254;
export const GIFT_CARD_MESSAGE_MAX_LENGTH = 450;

export function isGiftCardDesign(value: string): value is GiftCardDesign {
  return GIFT_CARD_DESIGNS.some((design) => design.name === value);
}

export function isGiftCardProductId(value: string): value is GiftCardProductId {
  return (GIFT_CARD_PRODUCT_IDS as readonly string[]).includes(value);
}

export function findGiftCardProduct(
  productId: string,
): GiftCardProduct | undefined {
  if (!isGiftCardProductId(productId)) {
    return undefined;
  }

  return GIFT_CARD_PRODUCTS[productId];
}

export function isValidGiftCardEmail(email: string): boolean {
  if (!email || email.length > GIFT_CARD_EMAIL_MAX_LENGTH) {
    return false;
  }

  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function randomGiftCodeChunk(): string {
  const bytes = new Uint8Array(4);
  crypto.getRandomValues(bytes);

  let chunk = "";

  for (const byte of bytes) {
    chunk += GIFT_CODE_ALPHABET[byte % GIFT_CODE_ALPHABET.length];
  }

  return chunk;
}

export function generateGiftCardCode(): string {
  return `GIFT-${randomGiftCodeChunk()}-${randomGiftCodeChunk()}`;
}

export function parseGiftCardQuantity(value: unknown): number | null {
  let quantity: number;

  if (typeof value === "number") {
    quantity = value;
  } else if (typeof value === "string" && /^\d+$/.test(value.trim())) {
    quantity = Number(value.trim());
  } else {
    return null;
  }

  if (
    !Number.isInteger(quantity) ||
    quantity < GIFT_CARD_MIN_QUANTITY ||
    quantity > GIFT_CARD_MAX_QUANTITY
  ) {
    return null;
  }

  return quantity;
}

export function giftCardCreditColumns(
  product: GiftCardProduct,
  quantity: number,
): Record<GiftCardCreditColumn, number> {
  return {
    single_view: product.creditColumn === "single_view" ? quantity : 0,
    single_view_3d: product.creditColumn === "single_view_3d" ? quantity : 0,
    full_report: product.creditColumn === "full_report" ? quantity : 0,
    full_report_3d: product.creditColumn === "full_report_3d" ? quantity : 0,
  };
}

export function formatGiftCardDollars(cents: number): string {
  const dollars = cents / 100;
  return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}
