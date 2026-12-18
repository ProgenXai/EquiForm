import { createRouteHandlerClient } from "@supabase/auth-helpers-nextjs";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export async function GET(request: Request) {
  const requestUrl = new URL(request.url);
  const code = requestUrl.searchParams.get("code");

  if (code) {
    const supabase = createRouteHandlerClient({ cookies });
    await supabase.auth.exchangeCodeForSession(code);
  }

  if (requestUrl.searchParams.get("next") === "/redeem") {
    const destination = new URL("/redeem", requestUrl.origin);
    const redeemCode = requestUrl.searchParams.get("redeem")?.trim();
    if (redeemCode) {
      destination.searchParams.set("code", redeemCode);
    }
    return NextResponse.redirect(destination);
  }

  return NextResponse.redirect(new URL("/home", requestUrl.origin));
}
