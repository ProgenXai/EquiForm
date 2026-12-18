import type { Metadata } from "next";

import SendGiftCardForm from "./SendGiftCardForm";

export const metadata: Metadata = {
  title: "Send Gift Card | EquiForm",
  description: "Email an EquiForm gift certificate to a giveaway winner",
};

export default function SendGiftCardPage() {
  return <SendGiftCardForm />;
}
