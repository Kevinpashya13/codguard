export interface MidtransRescueInput {
  order_id: string;
  external_order_id: string;
  customer_name: string;
  phone_number: string;
  original_amount_idr: number;
  discount_idr: number;
}

export interface MidtransRescueResult {
  payment_url: string;
  net_amount_idr: number;
  source: "midtrans_snap_sandbox" | "mock_qris_sandbox";
}

/**
 * Membuat tautan pembayaran QRIS Midtrans Snap Sandbox (dengan diskon ongkir).
 * Otomatis beralih ke tautan simulasi Sandbox apabila key belum diset atau timeout.
 */
export async function createMidtransQrisLink(
  input: MidtransRescueInput
): Promise<MidtransRescueResult> {
  const netAmount = Math.max(1000, input.original_amount_idr - input.discount_idr);
  const serverKey = process.env.MIDTRANS_SERVER_KEY?.trim();
  const isProd = process.env.MIDTRANS_IS_PRODUCTION === "true";

  if (serverKey && !serverKey.includes("...")) {
    try {
      const endpoint = isProd
        ? "https://app.midtrans.com/snap/v1/transactions"
        : "https://app.sandbox.midtrans.com/snap/v1/transactions";
      const basicAuth = Buffer.from(`${serverKey}:`).toString("base64");

      const res = await fetch(endpoint, {
        method: "POST",
        headers: {
          Authorization: `Basic ${basicAuth}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          transaction_details: {
            order_id: `CG-${input.external_order_id}-${Date.now().toString().slice(-4)}`,
            gross_amount: netAmount,
          },
          enabled_payments: ["gopay", "other_qris", "shopeepay"],
          customer_details: {
            first_name: input.customer_name,
            phone: input.phone_number,
          },
        }),
        signal: AbortSignal.timeout(3500),
      });

      if (res.ok) {
        const data = (await res.json()) as { redirect_url?: string };
        if (data.redirect_url) {
          return {
            payment_url: data.redirect_url,
            net_amount_idr: netAmount,
            source: "midtrans_snap_sandbox",
          };
        }
      }
    } catch {
      // Fallback aman ke Sandbox URL
    }
  }

  return {
    payment_url: `https://app.sandbox.midtrans.com/snap/v2/vtweb/codguard-${input.external_order_id.toLowerCase()}`,
    net_amount_idr: netAmount,
    source: "mock_qris_sandbox",
  };
}
