export type GiftCardDesignOption = {
  name: string;
  label: string;
  imagePath: string;
};

export const GIFT_CARD_DESIGNS = [
  {
    name: "general",
    label: "General",
    imagePath: "/gift-cards/general.png",
  },
  {
    name: "birthday",
    label: "Birthday",
    imagePath: "/gift-cards/birthday.png",
  },
  {
    name: "valentines",
    label: "Valentine's Day",
    imagePath: "/gift-cards/valentines.png",
  },
  {
    name: "stpatricks",
    label: "St. Patrick's Day",
    imagePath: "/gift-cards/stpatricks.png",
  },
  {
    name: "easter",
    label: "Easter",
    imagePath: "/gift-cards/easter.png",
  },
  {
    name: "mothersday",
    label: "Mother's Day",
    imagePath: "/gift-cards/mothersday.png",
  },
  {
    name: "fathersday",
    label: "Father's Day",
    imagePath: "/gift-cards/fathersday.png",
  },
  {
    name: "july4",
    label: "4th of July",
    imagePath: "/gift-cards/july4.png",
  },
  {
    name: "halloween",
    label: "Halloween",
    imagePath: "/gift-cards/halloween.png",
  },
  {
    name: "thanksgiving",
    label: "Thanksgiving",
    imagePath: "/gift-cards/thanksgiving.png",
  },
  {
    name: "christmas",
    label: "Christmas",
    imagePath: "/gift-cards/christmas.png",
  },
  {
    name: "newyear",
    label: "New Year's",
    imagePath: "/gift-cards/newyear.png",
  },
  {
    name: "graduation",
    label: "Graduation",
    imagePath: "/gift-cards/graduation.png",
  },
  {
    name: "thankyou",
    label: "Thank You",
    imagePath: "/gift-cards/thankyou.png",
  },
  {
    name: "congratulations",
    label: "Congratulations",
    imagePath: "/gift-cards/congratulations.png",
  },
  {
    name: "anniversary",
    label: "Anniversary",
    imagePath: "/gift-cards/anniversary.png",
  },
  {
    name: "wedding",
    label: "Wedding",
    imagePath: "/gift-cards/wedding.png",
  },
  {
    name: "retirement",
    label: "Retirement",
    imagePath: "/gift-cards/retirement.png",
  },
  {
    name: "getwell",
    label: "Get Well",
    imagePath: "/gift-cards/getwell.png",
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
export const GIFT_CARD_MIN_ITEM_QUANTITY = 0;
export const GIFT_CARD_MAX_QUANTITY = 10;

export type GiftCardQuantities = Record<GiftCardProductId, number>;

export const EMPTY_GIFT_CARD_QUANTITIES: GiftCardQuantities = {
  single_view: 0,
  single_view_3d: 0,
  full_report: 0,
  full_report_3d: 0,
};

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

function parseWholeNumber(value: unknown): number | null {
  if (typeof value === "number") {
    return Number.isInteger(value) ? value : null;
  }

  if (typeof value === "string" && /^\d+$/.test(value.trim())) {
    return Number(value.trim());
  }

  return null;
}

export function parseGiftCardQuantity(value: unknown): number | null {
  const quantity = parseWholeNumber(value);

  if (
    quantity === null ||
    quantity < GIFT_CARD_MIN_QUANTITY ||
    quantity > GIFT_CARD_MAX_QUANTITY
  ) {
    return null;
  }

  return quantity;
}

export function parseGiftCardItemQuantity(value: unknown): number | null {
  const quantity = parseWholeNumber(value);

  if (
    quantity === null ||
    quantity < GIFT_CARD_MIN_ITEM_QUANTITY ||
    quantity > GIFT_CARD_MAX_QUANTITY
  ) {
    return null;
  }

  return quantity;
}

export function giftCardQuantityTotal(quantities: GiftCardQuantities): number {
  return GIFT_CARD_PRODUCT_IDS.reduce(
    (total, productId) => total + quantities[productId],
    0,
  );
}

export function parseGiftCardQuantities(
  value: unknown,
): GiftCardQuantities | null {
  if (!value || typeof value !== "object") {
    return null;
  }

  const source = value as Record<string, unknown>;
  const quantities = { ...EMPTY_GIFT_CARD_QUANTITIES };

  for (const productId of GIFT_CARD_PRODUCT_IDS) {
    const quantity = parseGiftCardItemQuantity(source[productId]);

    if (quantity === null) {
      return null;
    }

    quantities[productId] = quantity;
  }

  if (giftCardQuantityTotal(quantities) < 1) {
    return null;
  }

  return quantities;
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

export function giftCardCreditColumnsFromQuantities(
  quantities: GiftCardQuantities,
): Record<GiftCardCreditColumn, number> {
  return {
    single_view: quantities.single_view,
    single_view_3d: quantities.single_view_3d,
    full_report: quantities.full_report,
    full_report_3d: quantities.full_report_3d,
  };
}

export function giftCardOrderTotalCents(quantities: GiftCardQuantities): number {
  return GIFT_CARD_PRODUCT_IDS.reduce(
    (total, productId) =>
      total + GIFT_CARD_PRODUCTS[productId].amountCents * quantities[productId],
    0,
  );
}

export function formatGiftCardDollars(cents: number): string {
  const dollars = cents / 100;
  return Number.isInteger(dollars) ? `$${dollars}` : `$${dollars.toFixed(2)}`;
}

export function formatGiftCardOrderSummary(
  quantities: GiftCardQuantities,
): string {
  const parts = GIFT_CARD_PRODUCT_IDS.filter(
    (productId) => quantities[productId] > 0,
  ).map(
    (productId) =>
      `${quantities[productId]} x ${GIFT_CARD_PRODUCTS[productId].name}`,
  );

  if (parts.length === 0) {
    return "Select at least one report.";
  }

  return `${parts.join(" + ")} = ${formatGiftCardDollars(
    giftCardOrderTotalCents(quantities),
  )}`;
}

export function giftCardCreditsFromMetadata(
  metadata: Record<string, string> | null | undefined,
): Record<GiftCardCreditColumn, number> | null {
  const meta = metadata ?? {};
  const hasAnyNewQuantity = GIFT_CARD_PRODUCT_IDS.some((productId) => {
    const value = meta[productId];
    return value != null && value.trim() !== "";
  });

  if (hasAnyNewQuantity) {
    const quantities = parseGiftCardQuantities({
      single_view: meta.single_view,
      single_view_3d: meta.single_view_3d,
      full_report: meta.full_report,
      full_report_3d: meta.full_report_3d,
    });

    return quantities ? giftCardCreditColumnsFromQuantities(quantities) : null;
  }

  const product = findGiftCardProduct(meta.product?.trim() ?? "");
  const quantityValue = meta.quantity;
  const quantity =
    quantityValue == null || quantityValue.trim() === ""
      ? 1
      : parseGiftCardQuantity(quantityValue);

  if (!product || quantity === null) {
    return null;
  }

  return giftCardCreditColumns(product, quantity);
}
