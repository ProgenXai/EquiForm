import { EMAIL_FROM } from "@/lib/email/templates";
import { getResendClient } from "@/lib/email/resend";
import {
  assertGiftCardDesign,
  renderGiftCardCertificate,
} from "@/lib/gift-cards/certificate";

const ACCENT = "#00d4c8";
const BG = "#0a0a0a";
const CARD_BG = "#18181b";
const TEXT = "#f4f4f5";
const MUTED = "#a1a1aa";

export type GiftCardCreditAmounts = {
  single_view: number;
  single_view_3d: number;
  full_report: number;
  full_report_3d: number;
};

const CREDIT_LABELS = [
  { key: "single_view", label: "Single View" },
  { key: "single_view_3d", label: "Single View with 3D" },
  { key: "full_report", label: "Four-View" },
  { key: "full_report_3d", label: "Four-View with 3D" },
] as const;

export function describeGiftCardContents(credits: GiftCardCreditAmounts): string {
  const parts = CREDIT_LABELS.flatMap((entry) => {
    const amount = Number(credits[entry.key]) || 0;
    if (amount <= 0) return [];

    const label = amount === 1 ? entry.label : entry.label.replace(/View/g, "Views");
    return [`${amount} ${label}`];
  });

  if (parts.length === 0) {
    return "report credits";
  }

  if (parts.length === 1) {
    return parts[0];
  }

  const last = parts[parts.length - 1];
  return `${parts.slice(0, -1).join(", ")} and ${last}`;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function singleLine(value: string): string {
  return value.replace(/[\r\n]+/g, " ").trim();
}

function redeemUrl(code: string): string {
  return `https://www.equiform.app/redeem?code=${encodeURIComponent(code)}`;
}

function emailLayout(title: string, bodyHtml: string): string {
  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:${BG};font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:${BG};padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:560px;background-color:${CARD_BG};border:1px solid #27272a;border-radius:12px;overflow:hidden;">
          <tr>
            <td style="padding:32px 28px 8px;text-align:center;">
              <p style="margin:0;font-size:28px;font-weight:700;color:${ACCENT};letter-spacing:-0.02em;">EquiForm</p>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 28px 32px;color:${TEXT};font-size:15px;line-height:1.65;">
              ${bodyHtml}
            </td>
          </tr>
          <tr>
            <td style="padding:0 28px 28px;text-align:center;">
              <p style="margin:0;font-size:12px;color:${MUTED};">EquiForm — AI-Powered Horse Conformation Analysis</p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

function certificateImageHtml(): string {
  return `<p style="margin:20px 0;text-align:center;">
    <img src="cid:gift-certificate" alt="EquiForm gift card" width="504" style="width:100%;max-width:504px;height:auto;border-radius:8px;display:block;" />
  </p>`;
}

function redeemButton(url: string): string {
  return `<p style="margin:24px 0 0;text-align:center;">
    <a href="${url}" style="display:inline-block;padding:12px 24px;background-color:${ACCENT};color:#000000;font-size:14px;font-weight:600;text-decoration:none;border-radius:8px;">Redeem your gift card</a>
  </p>`;
}

function recipientHtml(options: {
  fromName: string;
  message: string;
  contents: string;
  code: string;
  url: string;
}): string {
  const message = options.message
    ? `<p style="margin:0 0 16px;color:${TEXT};">${escapeHtml(options.message)}</p>`
    : "";

  return emailLayout(
    `${options.fromName} sent you an EquiForm gift card`,
    `
      <h1 style="margin:0 0 16px;font-size:22px;font-weight:600;color:${TEXT};">${escapeHtml(options.fromName)} sent you an EquiForm gift card</h1>
      <p style="margin:0 0 16px;color:${MUTED};">
        You can use it for an EquiForm horse conformation report.
      </p>
      ${message}
      ${certificateImageHtml()}
      <p style="margin:0 0 8px;color:${TEXT};"><strong>This gift card includes:</strong> ${escapeHtml(options.contents)}</p>
      <p style="margin:0 0 16px;color:${TEXT};"><strong>Your code:</strong> ${escapeHtml(options.code)}</p>
      <p style="margin:0;color:${MUTED};">
        Sign up or log in, enter the code, and the credits are added to your account.
      </p>
      ${redeemButton(options.url)}
    `,
  );
}

function recipientText(options: {
  fromName: string;
  message: string;
  contents: string;
  code: string;
  url: string;
}): string {
  const message = options.message ? `\n${options.message}\n` : "";

  return `${options.fromName} sent you an EquiForm gift card.
You can use it for an EquiForm horse conformation report.
${message}
This gift card includes: ${options.contents}
Your code: ${options.code}

Sign up or log in, enter the code, and the credits are added to your account.
${options.url}
`;
}

function buyerHtml(options: {
  recipientName: string;
  recipientEmail: string;
  message: string;
  contents: string;
  code: string;
  url: string;
}): string {
  const message = options.message
    ? `<p style="margin:0 0 16px;color:${TEXT};">${escapeHtml(options.message)}</p>`
    : "";

  return emailLayout(
    `Your EquiForm gift card for ${options.recipientName}`,
    `
      <h1 style="margin:0 0 16px;font-size:22px;font-weight:600;color:${TEXT};">Your gift card for ${escapeHtml(options.recipientName)}</h1>
      <p style="margin:0 0 16px;color:${MUTED};">
        This is your copy. We also emailed it to ${escapeHtml(options.recipientEmail)}.
      </p>
      ${message}
      ${certificateImageHtml()}
      <p style="margin:0 0 8px;color:${TEXT};"><strong>This gift card includes:</strong> ${escapeHtml(options.contents)}</p>
      <p style="margin:0 0 16px;color:${TEXT};"><strong>Code:</strong> ${escapeHtml(options.code)}</p>
      ${redeemButton(options.url)}
    `,
  );
}

function buyerText(options: {
  recipientName: string;
  recipientEmail: string;
  message: string;
  contents: string;
  code: string;
  url: string;
}): string {
  const message = options.message ? `\n${options.message}\n` : "";

  return `Your EquiForm gift card for ${options.recipientName}.
This is your copy. We also emailed it to ${options.recipientEmail}.
${message}
This gift card includes: ${options.contents}
Code: ${options.code}
${options.url}
`;
}

export async function sendGiftCardCertificateEmails(options: {
  design: string;
  code: string;
  recipientName: string;
  recipientEmail: string;
  fromName: string;
  message: string;
  buyerEmail: string | null;
  credits: GiftCardCreditAmounts;
}): Promise<void> {
  const resend = getResendClient();
  if (!resend) {
    throw new Error("Resend is not configured");
  }

  const design = assertGiftCardDesign(options.design);
  const certificate = await renderGiftCardCertificate({
    design,
    recipientName: options.recipientName,
    fromName: options.fromName,
    code: options.code,
  });
  const contents = describeGiftCardContents(options.credits);
  const url = redeemUrl(options.code);
  const fromName = singleLine(options.fromName);
  const recipientName = singleLine(options.recipientName);
  const message = options.message.trim();
  const attachment = {
    filename: "equiform-gift-card.jpg",
    content: certificate,
    contentType: "image/jpeg",
  };
  const inlineImage = {
    filename: "equiform-gift-card.jpg",
    content: certificate,
    contentType: "image/jpeg",
    contentId: "gift-certificate",
  };

  const recipientResult = await resend.emails.send({
    from: EMAIL_FROM,
    to: options.recipientEmail,
    subject: `${fromName} sent you an EquiForm gift card`,
    html: recipientHtml({
      fromName,
      message,
      contents,
      code: options.code,
      url,
    }),
    text: recipientText({
      fromName,
      message,
      contents,
      code: options.code,
      url,
    }),
    attachments: [inlineImage, attachment],
  });

  if (recipientResult.error) {
    throw new Error(recipientResult.error.message);
  }

  const buyerEmail = options.buyerEmail?.trim() ?? "";
  if (!buyerEmail || buyerEmail.toLowerCase() === options.recipientEmail.toLowerCase()) {
    return;
  }

  try {
    const buyerResult = await resend.emails.send({
      from: EMAIL_FROM,
      to: buyerEmail,
      subject: `Your EquiForm gift card for ${recipientName}`,
      html: buyerHtml({
        recipientName,
        recipientEmail: options.recipientEmail,
        message,
        contents,
        code: options.code,
        url,
      }),
      text: buyerText({
        recipientName,
        recipientEmail: options.recipientEmail,
        message,
        contents,
        code: options.code,
        url,
      }),
      attachments: [inlineImage, attachment],
    });

    if (buyerResult.error) {
      console.error("[gift-cards] buyer copy failed:", buyerResult.error.message);
    }
  } catch (error) {
    console.error("[gift-cards] buyer copy failed:", error);
  }
}
