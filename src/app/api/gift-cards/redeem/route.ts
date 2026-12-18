import { NextResponse } from "next/server";

import { normalizeRedeemCode } from "@/lib/redeem-code";
import { supabaseAdmin } from "@/lib/supabase";
import { USER_FACING } from "@/lib/user-facing-errors";

export const runtime = "nodejs";

const INVALID_CODE_ERROR = "That code isn't valid or has already been used";
const RATE_LIMIT_ERROR = "Too many attempts. Please wait a few minutes and try again.";
const MAX_CODE_LENGTH = 64;
const RATE_LIMIT_WINDOW_MS = 10 * 60 * 1000;
const RATE_LIMIT_MAX_ATTEMPTS = 8;

const CREDIT_COLUMNS = [
  {
    column: "single_view",
    balance: "single_view_balance",
    label: "Single View",
  },
  {
    column: "single_view_3d",
    balance: "single_view_3d_balance",
    label: "Single View with 3D",
  },
  {
    column: "full_report",
    balance: "full_report_balance",
    label: "Four-View",
  },
  {
    column: "full_report_3d",
    balance: "full_report_3d_balance",
    label: "Four-View with 3D",
  },
] as const;

type CreditColumn = (typeof CREDIT_COLUMNS)[number]["column"];
type BalanceColumn = (typeof CREDIT_COLUMNS)[number]["balance"];

type GiftCodeCreditRow = {
  id: string;
} & Record<CreditColumn, number>;

type AttemptBucket = {
  timestamps: number[];
};

const attemptBuckets = new Map<string, AttemptBucket>();

function clientAddress(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || request.headers.get("x-real-ip")?.trim() || "unknown";
}

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const bucket = attemptBuckets.get(key) ?? { timestamps: [] };
  const recent = bucket.timestamps.filter((timestamp) => now - timestamp < RATE_LIMIT_WINDOW_MS);

  if (recent.length >= RATE_LIMIT_MAX_ATTEMPTS) {
    attemptBuckets.set(key, { timestamps: recent });
    return true;
  }

  recent.push(now);
  attemptBuckets.set(key, { timestamps: recent });
  return false;
}

function addedCreditsMessage(
  credits: Array<{ amount: number; label: string }>,
): string {
  const parts = credits
    .filter((credit) => credit.amount > 0)
    .map((credit) => {
      const label =
        credit.amount === 1 ? credit.label : credit.label.replace(/View/g, "Views");
      return `${credit.amount} ${label}`;
    });

  if (parts.length === 0) {
    return "This code didn't include any report credits.";
  }

  if (parts.length === 1) {
    return `${parts[0]} added to your account`;
  }

  const last = parts[parts.length - 1];
  return `${parts.slice(0, -1).join(", ")} and ${last} added to your account`;
}

async function releaseGiftCode(giftCodeId: string, userId: string): Promise<void> {
  const { error } = await supabaseAdmin
    .from("gift_codes")
    .update({
      redeemed_by: null,
      redeemed_at: null,
    })
    .eq("id", giftCodeId)
    .eq("redeemed_by", userId);

  if (error) {
    console.error("[gift-cards/redeem] failed to release code:", error);
  }
}

export async function POST(request: Request) {
  const authHeader = request.headers.get("Authorization") ?? "";
  const jwt = authHeader.replace(/^Bearer\s+/i, "").trim();

  if (!jwt) {
    return NextResponse.json({ error: "Please sign in to redeem a code." }, { status: 401 });
  }

  const {
    data: { user },
    error: userError,
  } = await supabaseAdmin.auth.getUser(jwt);

  if (userError || !user) {
    return NextResponse.json({ error: "Please sign in to redeem a code." }, { status: 401 });
  }

  if (
    isRateLimited(`user:${user.id}`) ||
    isRateLimited(`ip:${clientAddress(request)}`)
  ) {
    return NextResponse.json({ error: RATE_LIMIT_ERROR }, { status: 429 });
  }

  let body: { code?: unknown };

  try {
    body = (await request.json()) as { code?: unknown };
  } catch {
    return NextResponse.json({ error: INVALID_CODE_ERROR }, { status: 400 });
  }

  const code =
    typeof body.code === "string" ? normalizeRedeemCode(body.code) : "";

  if (!code || code.length > MAX_CODE_LENGTH) {
    return NextResponse.json({ error: INVALID_CODE_ERROR }, { status: 400 });
  }

  const redeemedAt = new Date().toISOString();
  const { data: claimedRows, error: claimError } = await supabaseAdmin
    .from("gift_codes")
    .update({
      redeemed_by: user.id,
      redeemed_at: redeemedAt,
    })
    .eq("code", code)
    .is("redeemed_by", null)
    .select("id, single_view, single_view_3d, full_report, full_report_3d");

  if (claimError) {
    console.error("[gift-cards/redeem] claim failed:", claimError);
    return NextResponse.json({ error: USER_FACING.generic }, { status: 500 });
  }

  if (!claimedRows || claimedRows.length === 0) {
    return NextResponse.json({ error: INVALID_CODE_ERROR }, { status: 400 });
  }

  if (claimedRows.length > 1) {
    await Promise.all(
      claimedRows.map((row) => releaseGiftCode(row.id, user.id)),
    );
    console.error("[gift-cards/redeem] multiple gift codes matched", {
      code,
      count: claimedRows.length,
    });
    return NextResponse.json({ error: USER_FACING.generic }, { status: 500 });
  }

  const giftCode = claimedRows[0] as GiftCodeCreditRow;
  const credits = CREDIT_COLUMNS.map((entry) => ({
    column: entry.column,
    balance: entry.balance,
    label: entry.label,
    amount: Number(giftCode[entry.column]) || 0,
  })).filter((credit) => credit.amount > 0);

  const { data: existing, error: lookupError } = await supabaseAdmin
    .from("user_tokens")
    .select(
      "single_view_balance, single_view_3d_balance, full_report_balance, full_report_3d_balance",
    )
    .eq("user_id", user.id)
    .maybeSingle();

  if (lookupError) {
    console.error("[gift-cards/redeem] user_tokens lookup failed:", lookupError);
    await releaseGiftCode(giftCode.id, user.id);
    return NextResponse.json({ error: USER_FACING.generic }, { status: 500 });
  }

  const previousBalances: Record<BalanceColumn, number> = {
    single_view_balance: existing?.single_view_balance ?? 0,
    single_view_3d_balance: existing?.single_view_3d_balance ?? 0,
    full_report_balance: existing?.full_report_balance ?? 0,
    full_report_3d_balance: existing?.full_report_3d_balance ?? 0,
  };
  const nextBalances: Record<BalanceColumn, number> = { ...previousBalances };

  for (const credit of credits) {
    nextBalances[credit.balance] += credit.amount;
  }

  const createdTokenRow = !existing;
  const { error: balanceError } = createdTokenRow
    ? await supabaseAdmin.from("user_tokens").insert({
        user_id: user.id,
        ...nextBalances,
      })
    : await supabaseAdmin
        .from("user_tokens")
        .update(nextBalances)
        .eq("user_id", user.id);

  if (balanceError) {
    console.error("[gift-cards/redeem] user_tokens write failed:", balanceError);
    await releaseGiftCode(giftCode.id, user.id);
    return NextResponse.json({ error: USER_FACING.generic }, { status: 500 });
  }

  const insertedTransactionIds: string[] = [];

  for (const credit of credits) {
    const { data: transaction, error: transactionError } = await supabaseAdmin
      .from("token_transactions")
      .insert({
        user_id: user.id,
        amount: credit.amount,
        type: "redemption",
        description: `Redeemed ${code}: ${credit.label}`,
      })
      .select("id")
      .maybeSingle();

    if (transactionError || !transaction) {
      console.error("[gift-cards/redeem] token_transactions insert failed:", transactionError);

      if (insertedTransactionIds.length > 0) {
        await supabaseAdmin
          .from("token_transactions")
          .delete()
          .in("id", insertedTransactionIds);
      }

      if (createdTokenRow) {
        await supabaseAdmin.from("user_tokens").delete().eq("user_id", user.id);
      } else {
        await supabaseAdmin
          .from("user_tokens")
          .update(previousBalances)
          .eq("user_id", user.id);
      }

      await releaseGiftCode(giftCode.id, user.id);
      return NextResponse.json({ error: USER_FACING.generic }, { status: 500 });
    }

    insertedTransactionIds.push(transaction.id);
  }

  return NextResponse.json({
    message: addedCreditsMessage(credits),
  });
}
