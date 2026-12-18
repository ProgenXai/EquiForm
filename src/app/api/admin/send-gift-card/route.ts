import { NextResponse } from "next/server";

import { isAdminAuthenticated } from "@/lib/admin-auth";
import { sendGiftCardCertificateEmails } from "@/lib/gift-cards/send-gift-card-email";
import {
  GIFT_CARD_NAME_MAX_LENGTH,
  isGiftCardDesign,
  isValidGiftCardEmail,
} from "@/lib/stripe/gift-cards";
import { supabaseAdmin } from "@/lib/supabase";

export const runtime = "nodejs";
export const maxDuration = 60;

const GIVEAWAY_COPY_EMAIL = "brokenhranch@gmail.com";
const NO_CODES_MESSAGE = "No giveaway codes are left.";
const PRIZE_UNAVAILABLE_MESSAGE = "That prize is no longer available.";

const GIVEAWAY_COLUMNS =
  "id, code, design, recipient_name, recipient_email, from_name, single_view, single_view_3d, full_report, full_report_3d";

const PRIZE_CONTENTS = [
  { key: "full_report_3d", label: "Four-View + 3D", dollars: 24 },
  { key: "full_report", label: "Four-View", dollars: 18 },
  { key: "single_view_3d", label: "Single View + 3D", dollars: 14 },
  { key: "single_view", label: "Single View", dollars: 10 },
] as const;

type GiveawayCodeRow = {
  id: string;
  code: string;
  design: string | null;
  recipient_name: string | null;
  recipient_email: string | null;
  from_name: string | null;
  single_view: number;
  single_view_3d: number;
  full_report: number;
  full_report_3d: number;
};

type GiveawayPrize = {
  code: string;
  label: string;
  totalDollars: number;
};

function prizeTotalDollars(row: GiveawayCodeRow): number {
  return PRIZE_CONTENTS.reduce(
    (total, entry) => total + (Number(row[entry.key]) || 0) * entry.dollars,
    0,
  );
}

function prizeContents(row: GiveawayCodeRow): string {
  const parts = PRIZE_CONTENTS.flatMap((entry) => {
    const amount = Number(row[entry.key]) || 0;
    if (amount <= 0) return [];
    return [`${amount} ${entry.label}`];
  });

  return parts.join(", ");
}

function toPrize(row: GiveawayCodeRow): GiveawayPrize {
  const totalDollars = prizeTotalDollars(row);
  const contents = prizeContents(row);
  return {
    code: row.code,
    totalDollars,
    label: `${row.code}: ${contents} ($${totalDollars})`,
  };
}

async function listUnusedGiveawayPrizes(): Promise<GiveawayPrize[]> {
  const { data, error } = await supabaseAdmin
    .from("gift_codes")
    .select(GIVEAWAY_COLUMNS)
    .eq("type", "coupon")
    .like("code", "WIN-%")
    .is("redeemed_by", null)
    .is("emailed_at", null);

  if (error) {
    throw new Error(error.message);
  }

  return ((data ?? []) as GiveawayCodeRow[])
    .map(toPrize)
    .sort((left, right) => {
      if (left.totalDollars !== right.totalDollars) {
        return left.totalDollars - right.totalDollars;
      }
      return left.code.localeCompare(right.code);
    });
}

async function claimGiveawayCode(options: {
  code: string;
  winnerName: string;
  winnerEmail: string;
  design: string;
  fromName: string;
}): Promise<{ claimed: GiveawayCodeRow; previous: GiveawayCodeRow } | null> {
  const { data: previous, error: lookupError } = await supabaseAdmin
    .from("gift_codes")
    .select(GIVEAWAY_COLUMNS)
    .eq("code", options.code)
    .eq("type", "coupon")
    .like("code", "WIN-%")
    .is("redeemed_by", null)
    .is("emailed_at", null)
    .maybeSingle();

  if (lookupError) {
    throw new Error(lookupError.message);
  }

  if (!previous) {
    return null;
  }

  const { data: claimed, error: claimError } = await supabaseAdmin
    .from("gift_codes")
    .update({
      recipient_name: options.winnerName,
      recipient_email: options.winnerEmail,
      design: options.design,
      from_name: options.fromName,
      emailed_at: new Date().toISOString(),
    })
    .eq("id", previous.id)
    .eq("code", options.code)
    .eq("type", "coupon")
    .is("redeemed_by", null)
    .is("emailed_at", null)
    .select(GIVEAWAY_COLUMNS)
    .maybeSingle();

  if (claimError) {
    throw new Error(claimError.message);
  }

  if (!claimed) {
    return null;
  }

  return {
    claimed: claimed as GiveawayCodeRow,
    previous: previous as GiveawayCodeRow,
  };
}

async function releaseGiveawayClaim(
  claimed: GiveawayCodeRow,
  previous: GiveawayCodeRow,
): Promise<void> {
  const { error } = await supabaseAdmin
    .from("gift_codes")
    .update({
      recipient_name: previous.recipient_name,
      recipient_email: previous.recipient_email,
      design: previous.design,
      from_name: previous.from_name,
      emailed_at: null,
    })
    .eq("id", claimed.id)
    .eq("code", claimed.code);

  if (error) {
    console.error("[admin/send-gift-card] failed to release claim:", error);
  }
}

export async function GET() {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const prizes = await listUnusedGiveawayPrizes();
    return NextResponse.json({ prizes });
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Could not load giveaway codes.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!(await isAdminAuthenticated())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let body: {
    winner_name?: unknown;
    winner_email?: unknown;
    code?: unknown;
    design?: unknown;
    from_name?: unknown;
  };

  try {
    body = (await request.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const winnerName =
    typeof body.winner_name === "string" ? body.winner_name.trim() : "";
  const winnerEmail =
    typeof body.winner_email === "string" ? body.winner_email.trim() : "";
  const code = typeof body.code === "string" ? body.code.trim().toUpperCase() : "";
  const design = typeof body.design === "string" ? body.design.trim() : "";
  const fromName = typeof body.from_name === "string" ? body.from_name.trim() : "";

  if (!winnerName || winnerName.length > GIFT_CARD_NAME_MAX_LENGTH) {
    return NextResponse.json({ error: "Please enter the winner's name." }, { status: 400 });
  }

  if (!isValidGiftCardEmail(winnerEmail)) {
    return NextResponse.json({ error: "Please enter a valid winner email." }, { status: 400 });
  }

  if (!code.startsWith("WIN-")) {
    return NextResponse.json({ error: "Please choose a prize." }, { status: 400 });
  }

  if (!isGiftCardDesign(design)) {
    return NextResponse.json({ error: "Please choose an occasion." }, { status: 400 });
  }

  if (!fromName || fromName.length > GIFT_CARD_NAME_MAX_LENGTH) {
    return NextResponse.json({ error: "Please enter a from name." }, { status: 400 });
  }

  let claim: { claimed: GiveawayCodeRow; previous: GiveawayCodeRow } | null;

  try {
    claim = await claimGiveawayCode({
      code,
      winnerName,
      winnerEmail,
      design,
      fromName,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not claim a giveaway code.";
    return NextResponse.json({ error: message }, { status: 500 });
  }

  if (!claim) {
    const prizes = await listUnusedGiveawayPrizes().catch(() => []);
    return NextResponse.json(
      {
        error: prizes.length === 0 ? NO_CODES_MESSAGE : PRIZE_UNAVAILABLE_MESSAGE,
        prizes,
      },
      { status: 409 },
    );
  }

  try {
    await sendGiftCardCertificateEmails({
      design,
      code: claim.claimed.code,
      recipientName: winnerName,
      recipientEmail: winnerEmail,
      fromName,
      message: "",
      buyerEmail: GIVEAWAY_COPY_EMAIL,
      credits: {
        single_view: claim.claimed.single_view,
        single_view_3d: claim.claimed.single_view_3d,
        full_report: claim.claimed.full_report,
        full_report_3d: claim.claimed.full_report_3d,
      },
    });
  } catch (error) {
    console.error("[admin/send-gift-card] email failed:", error);
    await releaseGiveawayClaim(claim.claimed, claim.previous);
    const message = error instanceof Error ? error.message : "Could not send the gift card email.";
    const prizes = await listUnusedGiveawayPrizes().catch(() => null);
    return NextResponse.json({ error: message, prizes }, { status: 500 });
  }

  const prizes = await listUnusedGiveawayPrizes().catch(() => null);

  return NextResponse.json({
    email: winnerEmail,
    code: claim.claimed.code,
    prizes,
  });
}
