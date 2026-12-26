import crypto from "crypto";

const DEFAULT_DEV_SECRET = "cg_whsec_demo_secret_codguard_2026";

export function getStoreWebhookSecret(): string {
  return process.env.STORE_WEBHOOK_SECRET || DEFAULT_DEV_SECRET;
}

export function computeWebhookSignature(rawBody: string, secret = getStoreWebhookSecret()): string {
  const digest = crypto.createHmac("sha256", secret).update(rawBody, "utf8").digest("hex");
  return `sha256=${digest}`;
}

export function verifyWebhookSignature(
  rawBody: string,
  signatureHeader: string | null
): { valid: boolean; reason?: string } {
  if (!signatureHeader) {
    return { valid: false, reason: "Header X-Store-Signature tidak ditemukan." };
  }

  const expected = computeWebhookSignature(rawBody);
  const expectedBuf = Buffer.from(expected, "utf8");
  const receivedBuf = Buffer.from(signatureHeader.trim(), "utf8");

  if (expectedBuf.length !== receivedBuf.length) {
    return { valid: false, reason: "Format tanda tangan HMAC tidak cocok." };
  }

  const isMatch = crypto.timingSafeEqual(expectedBuf, receivedBuf);
  return isMatch ? { valid: true } : { valid: false, reason: "Tanda tangan HMAC tidak valid." };
}

export function getMaskedWebhookSecret(): string {
  const secret = getStoreWebhookSecret();
  if (secret.length <= 10) return "********";
  return `${secret.slice(0, 8)}••••••••${secret.slice(-4)}`;
}
