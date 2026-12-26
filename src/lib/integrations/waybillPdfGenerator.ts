import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { OrderItem } from "@/types/codguard";

export interface WaybillPdfInput {
  waybill_number: string;
  courier_name: string;
  external_order_id: string;
  store_name: string;
  customer_name: string;
  phone_number: string;
  address_raw: string;
  postal_code: string;
  total_amount_idr: number;
  is_prepaid_paid: boolean;
  prepaid_discount_idr?: number;
  items: OrderItem[];
  approved_by: string;
}

function sanitizeAscii(text: string): string {
  // StandardFonts di pdf-lib hanya mendukung WinAnsi/ASCII aman
  return text.replace(/[^\x20-\x7E]/g, " ");
}

function wrapText(text: string, maxChars: number): string[] {
  const words = sanitizeAscii(text).split(/\s+/);
  const lines: string[] = [];
  let current = "";
  for (const w of words) {
    if ((current + " " + w).trim().length > maxChars) {
      if (current) lines.push(current);
      current = w;
    } else {
      current = (current + " " + w).trim();
    }
  }
  if (current) lines.push(current);
  return lines;
}

/**
 * Render Label Resi Pengiriman A6 (105 x 148 mm) murni via pdf-lib (< 2MB, tanpa Puppeteer).
 * 100% kompatibel dengan Vercel Serverless Function.
 */
export async function generateWaybillPdfBytes(input: WaybillPdfInput): Promise<Uint8Array> {
  const pdfDoc = await PDFDocument.create();
  // Ukuran A6 portrait dalam point: 297.64 x 419.53
  const page = pdfDoc.addPage([297.64, 419.53]);
  const fontBold = await pdfDoc.embedFont(StandardFonts.HelveticaBold);
  const fontRegular = await pdfDoc.embedFont(StandardFonts.Helvetica);
  const fontMono = await pdfDoc.embedFont(StandardFonts.CourierBold);

  const navy = rgb(15 / 255, 41 / 255, 66 / 255);
  const teal = rgb(13 / 255, 110 / 255, 110 / 255);
  const emerald = rgb(21 / 255, 127 / 255, 94 / 255);
  const terracotta = rgb(200 / 255, 75 / 255, 49 / 255);
  const slate = rgb(0.25, 0.3, 0.35);
  const borderGray = rgb(0.82, 0.85, 0.88);

  // Outer Frame
  page.drawRectangle({
    x: 10,
    y: 10,
    width: 277.64,
    height: 399.53,
    borderColor: navy,
    borderWidth: 1.5,
  });

  // Top Header Bar (Deep Slate Navy)
  page.drawRectangle({
    x: 10,
    y: 365,
    width: 277.64,
    height: 44.53,
    color: navy,
  });

  page.drawText("CODGUARD VERIFIED LABEL", {
    x: 18,
    y: 392,
    size: 10,
    font: fontBold,
    color: rgb(1, 1, 1),
  });
  page.drawText(sanitizeAscii(input.courier_name.toUpperCase()), {
    x: 18,
    y: 376,
    size: 8.5,
    font: fontRegular,
    color: rgb(0.82, 0.93, 0.93),
  });

  // Payment Type Pill (Top Right)
  const badgeColor = input.is_prepaid_paid ? emerald : terracotta;
  const badgeLabel = input.is_prepaid_paid ? "LUNAS QRIS" : "COD TUNAI";
  page.drawRectangle({
    x: 196,
    y: 375,
    width: 82,
    height: 22,
    color: badgeColor,
  });
  page.drawText(badgeLabel, {
    x: 205,
    y: 382.5,
    size: 9,
    font: fontBold,
    color: rgb(1, 1, 1),
  });

  // Barcode Area
  let y = 352;
  page.drawText("NOMOR RESI / WAYBILL:", {
    x: 18,
    y,
    size: 7.5,
    font: fontBold,
    color: slate,
  });
  y -= 16;
  page.drawText(sanitizeAscii(input.waybill_number), {
    x: 18,
    y,
    size: 14,
    font: fontMono,
    color: navy,
  });

  // Vector Barcode Simulation (Deterministic from waybill characters)
  y -= 34;
  let barX = 18;
  const code = sanitizeAscii(input.waybill_number);
  for (let i = 0; i < code.length; i++) {
    const charCode = code.charCodeAt(i);
    for (let bit = 0; bit < 5; bit++) {
      const isThick = ((charCode >> bit) & 1) === 1;
      const width = isThick ? 2.4 : 1.1;
      if (barX + width < 278) {
        page.drawRectangle({
          x: barX,
          y,
          width,
          height: 28,
          color: rgb(0.08, 0.1, 0.14),
        });
      }
      barX += width + 1.5;
    }
  }

  // Divider
  y -= 10;
  page.drawLine({
    start: { x: 14, y },
    end: { x: 283, y },
    thickness: 0.8,
    color: borderGray,
  });

  // Payment Amount Highlight Box
  y -= 34;
  page.drawRectangle({
    x: 18,
    y,
    width: 261,
    height: 26,
    color: input.is_prepaid_paid ? rgb(0.91, 0.96, 0.94) : rgb(0.99, 0.93, 0.91),
    borderColor: badgeColor,
    borderWidth: 0.8,
  });

  const amountText = input.is_prepaid_paid
    ? "TAGIHAN KURIR: Rp 0 (SUDAH LUNAS VIA QRIS)"
    : `TAGIHAN COD: Rp ${input.total_amount_idr.toLocaleString("id-ID")}`;

  page.drawText(amountText, {
    x: 24,
    y: y + 9,
    size: 9.5,
    font: fontBold,
    color: badgeColor,
  });

  // Penerima (Recipient)
  y -= 18;
  page.drawText("PENERIMA:", { x: 18, y, size: 7.5, font: fontBold, color: teal });
  y -= 13;
  page.drawText(sanitizeAscii(input.customer_name), {
    x: 18,
    y,
    size: 11,
    font: fontBold,
    color: navy,
  });
  y -= 12;
  page.drawText(`HP: ${sanitizeAscii(input.phone_number)}   |   KODE POS: ${sanitizeAscii(input.postal_code)}`, {
    x: 18,
    y,
    size: 8.5,
    font: fontMono,
    color: slate,
  });

  y -= 14;
  const addrLines = wrapText(input.address_raw, 44).slice(0, 4);
  for (const line of addrLines) {
    page.drawText(line, { x: 18, y, size: 8.5, font: fontRegular, color: rgb(0.15, 0.18, 0.22) });
    y -= 11;
  }

  // Divider
  y -= 4;
  page.drawLine({
    start: { x: 14, y },
    end: { x: 283, y },
    thickness: 0.8,
    color: borderGray,
  });

  // Pengirim (Sender)
  y -= 14;
  page.drawText(`PENGIRIM: ${sanitizeAscii(input.store_name)}`, {
    x: 18,
    y,
    size: 8.5,
    font: fontBold,
    color: navy,
  });
  y -= 12;
  page.drawText(`ORDER ID: ${sanitizeAscii(input.external_order_id)}`, {
    x: 18,
    y,
    size: 8,
    font: fontMono,
    color: slate,
  });

  // Item List
  y -= 16;
  page.drawText("ISI PAKET:", { x: 18, y, size: 7.5, font: fontBold, color: teal });
  y -= 12;
  for (const item of input.items.slice(0, 3)) {
    const line = `${item.qty}x ${sanitizeAscii(item.name)} (${sanitizeAscii(item.sku)})`;
    page.drawText(line.slice(0, 48), {
      x: 18,
      y,
      size: 8,
      font: fontRegular,
      color: rgb(0.15, 0.18, 0.22),
    });
    y -= 11;
  }

  // Footer Audit Trail (HITL Proof)
  page.drawLine({
    start: { x: 14, y: 34 },
    end: { x: 283, y: 34 },
    thickness: 0.8,
    color: borderGray,
  });
  page.drawText(
    `Disetujui Manusia (HITL): ${sanitizeAscii(input.approved_by)} | CODGuard Dispatch`,
    {
      x: 18,
      y: 20,
      size: 7,
      font: fontRegular,
      color: slate,
    }
  );

  return pdfDoc.save();
}

/**
 * Opsional upload ke Supabase Storage bucket `labels` jika kredensial tersedia.
 * Jika tidak dikonfigurasi, mengembalikan URL endpoint lokal `/api/shipments/[id]/label`.
 */
export async function uploadLabelOrFallbackUrl(
  shipmentId: string,
  waybillNumber: string,
  pdfBytes: Uint8Array
): Promise<string> {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();

  if (supabaseUrl && serviceKey && !supabaseUrl.includes("[PROJECT]")) {
    try {
      const filePath = `${waybillNumber}.pdf`;
      const uploadRes = await fetch(
        `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/labels/${filePath}`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${serviceKey}`,
            apikey: serviceKey,
            "Content-Type": "application/pdf",
            "x-upsert": "true",
          },
          body: Buffer.from(pdfBytes),
          signal: AbortSignal.timeout(3500),
        }
      );

      if (uploadRes.ok) {
        return `${supabaseUrl.replace(/\/$/, "")}/storage/v1/object/public/labels/${filePath}`;
      }
    } catch {
      // Fallback ke route PDF lokal
    }
  }

  return `/api/shipments/${shipmentId}/label`;
}
