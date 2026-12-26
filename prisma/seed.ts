import { Prisma, PrismaClient } from "@prisma/client";
import { DEFAULT_RED_ZONE_DISTRICTS, LOCAL_POSTAL_CODE_DIRECTORY } from "../src/lib/risk/redZones";
import { computeDeterministicRiskScore } from "../src/lib/risk/riskScoringEngine";
import { BuyerIntent, GeoMatchStatus, OrderStatus } from "../src/types/codguard";

const prisma = new PrismaClient();

interface SeedOrderSpec {
  external_order_id: string;
  store_name: string;
  customer_name: string;
  phone_number: string;
  total_cod_orders: number;
  cod_success_count: number;
  cod_rto_count: number;
  recent_orders_15m?: number;
  is_flagged?: boolean;
  address_raw: string;
  district_name: string;
  postal_code: string;
  geo_match_status: GeoMatchStatus;
  total_amount_idr: number;
  shipping_cost_est_idr: number;
  items: { sku: string; name: string; qty: number; price_idr: number }[];
  order_created_hour: number;
  status: OrderStatus;
  buyer_intent?: BuyerIntent;
  agent_chat_msg?: string;
  buyer_chat_msg?: string;
  agent_summary_plain: string;
  shipment?: {
    decision_type: "APPROVE_COD" | "OFFER_PREPAID" | "REJECT_ORDER";
    courier_name?: string;
    waybill_number?: string;
    prepaid_payment_url?: string;
    prepaid_discount_idr?: number;
    prepaid_status?: "NONE" | "WAITING" | "PAID";
  };
}

/**
 * 30 Pesanan Sintetis + 25 Profil Pembeli Fiktif (100% Data Dummy 0812-0000-XXXX)
 * - 12 Order Aman (LOW)
 * - 8 Order Abu-abu / Target Rescue QRIS (MEDIUM)
 * - 10 Order Fiktif / Risiko Tinggi (HIGH)
 */
const SEED_ORDERS: SeedOrderSpec[] = [
  // ================= SKENARIO 1: 12 ORDER AMAN (LOW, Skor 5-35) =================
  {
    external_order_id: "ORD-901",
    store_name: "Nusantara Streetwear",
    customer_name: "Rina Kusuma",
    phone_number: "081200001001",
    total_cod_orders: 4,
    cod_success_count: 4,
    cod_rto_count: 0,
    address_raw: "Jl. Melati No. 14 RT 02 RW 05, Beji, Depok",
    district_name: "Beji",
    postal_code: "16421",
    geo_match_status: "MATCHED",
    total_amount_idr: 165000,
    shipping_cost_est_idr: 22000,
    items: [{ sku: "KAOS-OVS-M", name: "Kaos Oversize Katun Combed M", qty: 1, price_idr: 165000 }],
    order_created_hour: 13,
    status: "NEEDS_APPROVAL",
    agent_summary_plain: "Pelanggan loyal dengan 4x COD sukses tanpa pernah retur. Alamat lengkap cocok dengan kode pos Depok. Aman disetujui kirim COD.",
  },
  {
    external_order_id: "ORD-902",
    store_name: "Nusantara Streetwear",
    customer_name: "Dimas Anggara",
    phone_number: "081200001002",
    total_cod_orders: 5,
    cod_success_count: 5,
    cod_rto_count: 0,
    address_raw: "Jl. Kemang Raya No. 28 RT 04 RW 01, Mampang Prapatan",
    district_name: "Mampang Prapatan",
    postal_code: "12730",
    geo_match_status: "MATCHED",
    total_amount_idr: 215000,
    shipping_cost_est_idr: 18000,
    items: [{ sku: "CHINO-KHK-32", name: "Celana Chino Slim Fit Khaki 32", qty: 1, price_idr: 215000 }],
    order_created_hour: 10,
    status: "APPROVED_DISPATCHED",
    agent_summary_plain: "Riwayat 5x COD sukses 100%, alamat Jakarta Selatan valid, nominal wajar. Disetujui untuk cetak resi J&T.",
    shipment: {
      decision_type: "APPROVE_COD",
      courier_name: "J&T Express (Sandbox)",
      waybill_number: "JP-2026-8841002",
      prepaid_status: "NONE",
    },
  },
  {
    external_order_id: "ORD-903",
    store_name: "Herbal Nusantara D2C",
    customer_name: "Siti Nurhaliza Putri",
    phone_number: "081200001003",
    total_cod_orders: 3,
    cod_success_count: 3,
    cod_rto_count: 0,
    address_raw: "Jl. Dago Asri Blok C2 No. 9 RT 03, Coblong, Bandung",
    district_name: "Coblong",
    postal_code: "40132",
    geo_match_status: "MATCHED",
    total_amount_idr: 145000,
    shipping_cost_est_idr: 20000,
    items: [{ sku: "MADU-HUTAN-500", name: "Madu Hutan Asli Sumbawa 500ml", qty: 1, price_idr: 145000 }],
    order_created_hour: 11,
    status: "APPROVED_DISPATCHED",
    agent_summary_plain: "Pelanggan berulang 3x sukses tanpa kendala, alamat lengkap & cocok kode pos Coblong.",
    shipment: {
      decision_type: "APPROVE_COD",
      courier_name: "SiCepat REG (Sandbox)",
      waybill_number: "SC-2026-7712003",
      prepaid_status: "NONE",
    },
  },
  {
    external_order_id: "ORD-905",
    store_name: "Nusantara Streetwear",
    customer_name: "Fajar Nugroho",
    phone_number: "081200001004",
    total_cod_orders: 6,
    cod_success_count: 6,
    cod_rto_count: 0,
    address_raw: "Jl. Kaliurang KM 6 No. 41 RT 05, Depok Sleman",
    district_name: "Depok Sleman",
    postal_code: "55281",
    geo_match_status: "MATCHED",
    total_amount_idr: 189000,
    shipping_cost_est_idr: 24000,
    items: [{ sku: "FLANEL-NVY-L", name: "Kemeja Flanel Kotak Navy L", qty: 1, price_idr: 189000 }],
    order_created_hour: 14,
    status: "NEEDS_APPROVAL",
    agent_summary_plain: "Pelanggan setia 6x COD berhasil. Alamat Sleman tervalidasi presisi. Siap cetak resi tanpa perlu chat verifikasi.",
  },
  {
    external_order_id: "ORD-906",
    store_name: "Herbal Nusantara D2C",
    customer_name: "Nadia Kartika",
    phone_number: "081200001005",
    total_cod_orders: 4,
    cod_success_count: 4,
    cod_rto_count: 0,
    address_raw: "Perum BSD Griya Loka Blok E4 No. 11 RT 02, Serpong",
    district_name: "Serpong",
    postal_code: "15310",
    geo_match_status: "MATCHED",
    total_amount_idr: 235000,
    shipping_cost_est_idr: 19000,
    items: [{ sku: "TEH-DETOX-2", name: "Paket Teh Herbal Detox 2 Box", qty: 1, price_idr: 235000 }],
    order_created_hour: 9,
    status: "APPROVED_DISPATCHED",
    agent_summary_plain: "4x COD sukses tanpa retur. Alamat Perumahan BSD memiliki blok dan nomor rumah jelas.",
    shipment: {
      decision_type: "APPROVE_COD",
      courier_name: "JNE Regular (Sandbox)",
      waybill_number: "JN-2026-5521006",
      prepaid_status: "NONE",
    },
  },
  {
    external_order_id: "ORD-907",
    store_name: "Nusantara Streetwear",
    customer_name: "Bagus Setiawan",
    phone_number: "081200001006",
    total_cod_orders: 3,
    cod_success_count: 3,
    cod_rto_count: 0,
    address_raw: "Jl. Dharmawangsa No. 72 RT 06 RW 03, Sukolilo, Surabaya",
    district_name: "Sukolilo",
    postal_code: "60111",
    geo_match_status: "MATCHED",
    total_amount_idr: 129000,
    shipping_cost_est_idr: 26000,
    items: [{ sku: "TOPI-CORD-BLK", name: "Topi Corduroy Vintage Hitam", qty: 1, price_idr: 129000 }],
    order_created_hour: 16,
    status: "NEEDS_APPROVAL",
    agent_summary_plain: "Riwayat baik (3x sukses), alamat Surabaya cocok kode pos, nominal aman. Direkomendasikan Approve COD.",
  },
  {
    external_order_id: "ORD-908",
    store_name: "Aksesoris Lokal ID",
    customer_name: "Lestari Wulandari",
    phone_number: "081200001007",
    total_cod_orders: 5,
    cod_success_count: 5,
    cod_rto_count: 0,
    address_raw: "Jl. Boulevard Barat Blok LC6 No. 18 RT 01, Kelapa Gading",
    district_name: "Kelapa Gading",
    postal_code: "14240",
    geo_match_status: "MATCHED",
    total_amount_idr: 98000,
    shipping_cost_est_idr: 16000,
    items: [{ sku: "STRAP-LTH-BRN", name: "Tali Jam Kulit Sintetis Coklat", qty: 1, price_idr: 98000 }],
    order_created_hour: 12,
    status: "APPROVED_DISPATCHED",
    agent_summary_plain: "Pelanggan loyal 5x transaksi sukses. Risiko sangat rendah.",
    shipment: {
      decision_type: "APPROVE_COD",
      courier_name: "J&T Express (Sandbox)",
      waybill_number: "JP-2026-8841008",
      prepaid_status: "NONE",
    },
  },
  {
    external_order_id: "ORD-909",
    store_name: "Nusantara Streetwear",
    customer_name: "Arif Rahman",
    phone_number: "081200001008",
    total_cod_orders: 3,
    cod_success_count: 3,
    cod_rto_count: 0,
    address_raw: "Jl. Raya Dramaga No. 55 RT 02 RW 04, Dramaga, Bogor",
    district_name: "Dramaga",
    postal_code: "16680",
    geo_match_status: "MATCHED",
    total_amount_idr: 175000,
    shipping_cost_est_idr: 20000,
    items: [{ sku: "HOODIE-GRY-L", name: "Hoodie Fleece Basic Abu L", qty: 1, price_idr: 175000 }],
    order_created_hour: 15,
    status: "NEEDS_APPROVAL",
    agent_summary_plain: "3x COD sukses tanpa masalah, alamat Dramaga Bogor jelas dan cocok dengan kode pos 16680.",
  },
  {
    external_order_id: "ORD-910",
    store_name: "Aksesoris Lokal ID",
    customer_name: "Maya Puspitasari",
    phone_number: "081200001009",
    total_cod_orders: 4,
    cod_success_count: 4,
    cod_rto_count: 0,
    address_raw: "Jl. Pemuda No. 102 RT 03 RW 02, Semarang Selatan",
    district_name: "Semarang Selatan",
    postal_code: "50241",
    geo_match_status: "MATCHED",
    total_amount_idr: 85000,
    shipping_cost_est_idr: 22000,
    items: [{ sku: "POUCH-CNV-CRM", name: "Pouch Kanvas Travel Cream", qty: 1, price_idr: 85000 }],
    order_created_hour: 17,
    status: "APPROVED_DISPATCHED",
    agent_summary_plain: "Order aman dari pelanggan berulang dengan alamat lengkap di Semarang.",
    shipment: {
      decision_type: "APPROVE_COD",
      courier_name: "SiCepat REG (Sandbox)",
      waybill_number: "SC-2026-7712010",
      prepaid_status: "NONE",
    },
  },
  {
    external_order_id: "ORD-911",
    store_name: "Herbal Nusantara D2C",
    customer_name: "Hadi Prasetyo",
    phone_number: "081200001010",
    total_cod_orders: 0,
    cod_success_count: 0,
    cod_rto_count: 0,
    address_raw: "Jl. Senopati No. 33 RT 01 RW 02, Kebayoran Baru",
    district_name: "Kebayoran Baru",
    postal_code: "12190",
    geo_match_status: "MATCHED",
    total_amount_idr: 155000,
    shipping_cost_est_idr: 16000,
    items: [{ sku: "VIT-IMUN-30", name: "Suplemen Herbal Imun 30 Kapsul", qty: 1, price_idr: 155000 }],
    order_created_hour: 11,
    status: "NEEDS_APPROVAL",
    agent_summary_plain: "Pembeli baru tetapi alamat Jakarta Selatan sangat lengkap, kode pos cocok, dan nominal wajar di bawah batas aman.",
  },
  {
    external_order_id: "ORD-912",
    store_name: "Nusantara Streetwear",
    customer_name: "Putri Maharani",
    phone_number: "081200001011",
    total_cod_orders: 3,
    cod_success_count: 3,
    cod_rto_count: 0,
    address_raw: "Jl. Rungkut Asri Timur Blok G No. 8 RT 04, Rungkut",
    district_name: "Rungkut",
    postal_code: "60293",
    geo_match_status: "MATCHED",
    total_amount_idr: 240000,
    shipping_cost_est_idr: 25000,
    items: [{ sku: "CARDI-KNIT-M", name: "Cardigan Rajut Premium Oat M", qty: 1, price_idr: 240000 }],
    order_created_hour: 18,
    status: "NEEDS_APPROVAL",
    agent_summary_plain: "Pelanggan loyal Surabaya (3x sukses, 0 retur), alamat perumahan memiliki blok & nomor rumah lengkap.",
  },
  {
    external_order_id: "ORD-913",
    store_name: "Aksesoris Lokal ID",
    customer_name: "Irfan Hakim Saputra",
    phone_number: "081200001012",
    total_cod_orders: 4,
    cod_success_count: 4,
    cod_rto_count: 0,
    address_raw: "Jl. Sunset Road No. 88 RT 02, Kuta, Badung",
    district_name: "Kuta",
    postal_code: "80361",
    geo_match_status: "MATCHED",
    total_amount_idr: 195000,
    shipping_cost_est_idr: 30000,
    items: [{ sku: "SUNGLASS-UV400", name: "Kacamata Polarized UV400 Matte", qty: 1, price_idr: 195000 }],
    order_created_hour: 14,
    status: "APPROVED_DISPATCHED",
    agent_summary_plain: "4x COD sukses, alamat Bali valid dan terkonfirmasi.",
    shipment: {
      decision_type: "APPROVE_COD",
      courier_name: "JNE Regular (Sandbox)",
      waybill_number: "JN-2026-5521013",
      prepaid_status: "NONE",
    },
  },

  // ================= SKENARIO 2: 8 ORDER ABU-ABU / RESCUE TARGET (MEDIUM, 40-69) =================
  {
    external_order_id: "ORD-914",
    store_name: "Nusantara Streetwear",
    customer_name: "Budi Santoso",
    phone_number: "081200009941",
    total_cod_orders: 0,
    cod_success_count: 0,
    cod_rto_count: 0,
    address_raw: "Perum Griya Indah dekat masjid, Kec. Cibinong",
    district_name: "Cibinong",
    postal_code: "16911",
    geo_match_status: "PARTIAL",
    total_amount_idr: 425000,
    shipping_cost_est_idr: 24000,
    items: [{ sku: "JK-BLK-L", name: "Jaket Parasut Hitam L", qty: 1, price_idr: 425000 }],
    order_created_hour: 14,
    status: "AWAITING_BUYER",
    agent_chat_msg:
      "Halo Kak Budi Santoso, kami dari tim verifikasi Nusantara Streetwear. Konfirmasi pesanan COD 1x Jaket Parasut Hitam L senilai Rp425.000. Boleh dibantu nomor rumah/blok dan warna pagar di Perum Griya Indah Cibinong agar kurir mudah menemukan alamat? Jika mau pindah bayar QRIS, ada diskon ongkir Rp10.000 ya Kak.",
    agent_summary_plain:
      "Pembeli baru dengan nominal COD Rp425.000 (>Rp300.000) dan alamat Cibinong belum mencantumkan nomor rumah/blok. Agen sudah mengirim chat konfirmasi — silakan uji balasan lewat Simulator HP Pembeli.",
  },
  {
    external_order_id: "ORD-915",
    store_name: "Nusantara Streetwear",
    customer_name: "Rizky Ramadhan",
    phone_number: "081200002002",
    total_cod_orders: 0,
    cod_success_count: 0,
    cod_rto_count: 0,
    address_raw: "Komplek Cileungsi Indah belakang klinik, Cileungsi",
    district_name: "Cileungsi",
    postal_code: "16820",
    geo_match_status: "PARTIAL",
    total_amount_idr: 385000,
    shipping_cost_est_idr: 24000,
    items: [{ sku: "SEPATU-SNK-42", name: "Sneakers Kanvas Retro Putih 42", qty: 1, price_idr: 385000 }],
    order_created_hour: 16,
    status: "AWAITING_BUYER",
    agent_chat_msg:
      "Halo Kak Rizky Ramadhan, mohon konfirmasi pesanan COD Sneakers Kanvas Retro Putih 42 (Rp385.000) dari Nusantara Streetwear. Boleh info nomor blok/rumah di Komplek Cileungsi Indah? Tersedia diskon ongkir Rp10.000 bila Kakak pilih bayar via QRIS.",
    agent_summary_plain:
      "Pembeli baru memesan Rp385.000 di area Cileungsi (zona rawan retur) tanpa nomor rumah. Menunggu balasan pembeli di Simulator HP.",
  },
  {
    external_order_id: "ORD-916",
    store_name: "Herbal Nusantara D2C",
    customer_name: "Agus Salim",
    phone_number: "081200002003",
    total_cod_orders: 0,
    cod_success_count: 0,
    cod_rto_count: 0,
    address_raw: "Gg. Mawar dekat warung bakso, Pulo Gadung",
    district_name: "Pulo Gadung",
    postal_code: "13220",
    geo_match_status: "PARTIAL",
    total_amount_idr: 460000,
    shipping_cost_est_idr: 20000,
    items: [{ sku: "PAKET-PROPOLIS-3", name: "Paket Propolis Premium Isi 3", qty: 1, price_idr: 460000 }],
    order_created_hour: 19,
    status: "NEEDS_APPROVAL",
    buyer_intent: "REQUEST_PREPAID",
    agent_chat_msg:
      "Halo Kak Agus Salim, konfirmasi pesanan COD Paket Propolis Premium Isi 3 Rp460.000. Boleh dibantu patokan rumah di Gg. Mawar Pulo Gadung? Kalau berkenan pindah QRIS dapat potongan ongkir Rp10.000.",
    buyer_chat_msg: "Iya betul saya pesan, rumah cat hijau no 7. Boleh deh pindah QRIS biar dapat diskon ongkir.",
    agent_summary_plain:
      "Pembeli kooperatif memberi patokan rumah (cat hijau no 7) dan meminta pindah ke QRIS. Sangat disarankan klik 'Tawarkan Pindah QRIS'.",
  },
  {
    external_order_id: "ORD-917",
    store_name: "Nusantara Streetwear",
    customer_name: "Dewi Lestari",
    phone_number: "081200002004",
    total_cod_orders: 0,
    cod_success_count: 0,
    cod_rto_count: 0,
    address_raw: "Jl. Tanjung Duren Barat dekat indomaret, Grogol Petamburan",
    district_name: "Grogol Petamburan",
    postal_code: "11470",
    geo_match_status: "PARTIAL",
    total_amount_idr: 510000,
    shipping_cost_est_idr: 18000,
    items: [{ sku: "TAS-SLING-PRO", name: "Tas Ransel Waterproof Urban", qty: 1, price_idr: 510000 }],
    order_created_hour: 13,
    status: "PREPAID_OFFERED",
    buyer_intent: "REQUEST_PREPAID",
    agent_chat_msg:
      "Halo Kak Dewi Lestari, konfirmasi pesanan Tas Ransel Waterproof Urban Rp510.000. Boleh info nomor rumah/kost? Jika pindah QRIS ada potongan ongkir Rp10.000.",
    buyer_chat_msg: "Oh siap kak, aku mau bayar pakai QRIS aja ya biar praktis pas kurir datang.",
    agent_summary_plain:
      "Tautan QRIS Midtrans Sandbox (diskon ongkir Rp10.000) sudah dikirim ke pembeli. Menunggu pelunasan — bisa disimulasikan lunas di menu Resi & QRIS.",
    shipment: {
      decision_type: "OFFER_PREPAID",
      prepaid_payment_url: "https://app.sandbox.midtrans.com/snap/v2/vtweb/demo-ord-917",
      prepaid_discount_idr: 10000,
      prepaid_status: "WAITING",
    },
  },
  {
    external_order_id: "ORD-918",
    store_name: "Nusantara Streetwear",
    customer_name: "Wahyu Hidayat",
    phone_number: "081200002005",
    total_cod_orders: 0,
    cod_success_count: 0,
    cod_rto_count: 0,
    address_raw: "Jl. Merdeka dekat toko buku, Sumur Bandung",
    district_name: "Sumur Bandung",
    postal_code: "40111",
    geo_match_status: "PARTIAL",
    total_amount_idr: 365000,
    shipping_cost_est_idr: 22000,
    items: [{ sku: "JKT-DENIM-XL", name: "Jaket Denim Washed XL", qty: 1, price_idr: 365000 }],
    order_created_hour: 15,
    status: "PREPAID_PAID",
    buyer_intent: "REQUEST_PREPAID",
    agent_chat_msg:
      "Halo Kak Wahyu Hidayat, konfirmasi pesanan COD Jaket Denim Washed XL Rp365.000 di Sumur Bandung. Boleh konfirmasi nomor rumah atau mau pindah QRIS diskon Rp10.000?",
    buyer_chat_msg: "Pindah QRIS aja kak, saya transfer sekarang.",
    agent_summary_plain:
      "Berhasil diselamatkan ke pembayaran QRIS! Tagihan sudah LUNAS dan label resi non-COD siap cetak.",
    shipment: {
      decision_type: "OFFER_PREPAID",
      courier_name: "J&T Express (Sandbox)",
      waybill_number: "JP-2026-QRIS918",
      prepaid_payment_url: "https://app.sandbox.midtrans.com/snap/v2/vtweb/demo-ord-918",
      prepaid_discount_idr: 10000,
      prepaid_status: "PAID",
    },
  },
  {
    external_order_id: "ORD-919",
    store_name: "Herbal Nusantara D2C",
    customer_name: "Taufik Ismail",
    phone_number: "081200002006",
    total_cod_orders: 0,
    cod_success_count: 0,
    cod_rto_count: 0,
    address_raw: "Dekat Puskesmas Beji Timur, Depok",
    district_name: "Beji",
    postal_code: "16424",
    geo_match_status: "PARTIAL",
    total_amount_idr: 580000,
    shipping_cost_est_idr: 22000,
    items: [{ sku: "BUNDLE-GOLD-4", name: "Paket Herbal Stamina Keluarga Isi 4", qty: 1, price_idr: 580000 }],
    order_created_hour: 17,
    status: "NEEDS_APPROVAL",
    buyer_intent: "COOPERATIVE_CONFIRMED",
    agent_chat_msg:
      "Halo Kak Taufik Ismail, konfirmasi pesanan COD Rp580.000 dari Herbal Nusantara D2C. Boleh dibantu nomor rumah di dekat Puskesmas Beji Timur?",
    buyer_chat_msg: "Iya betul kak, rumah saya persis 3 rumah di sebelah kiri Puskesmas Beji Timur, pagar biru No. 12. Siap uang tunai pas.",
    agent_summary_plain:
      "Pembeli sangat kooperatif dan memberikan patokan spesifik (pagar biru No. 12 sebelah Puskesmas). Skor risiko turun drastis ke kategori Aman.",
  },
  {
    external_order_id: "ORD-920",
    store_name: "Aksesoris Lokal ID",
    customer_name: "Salsa Aulia",
    phone_number: "081200002007",
    total_cod_orders: 1,
    cod_success_count: 0,
    cod_rto_count: 1,
    address_raw: "Jl. Gatot Subroto No. 45 RT 03, Medan Barat",
    district_name: "Medan Barat",
    postal_code: "20112",
    geo_match_status: "MATCHED",
    total_amount_idr: 350000,
    shipping_cost_est_idr: 34000,
    items: [{ sku: "WATCH-MIN-RG", name: "Jam Tangan Minimalis Rose Gold", qty: 1, price_idr: 350000 }],
    order_created_hour: 11,
    status: "PREPAID_PAID",
    buyer_intent: "REQUEST_PREPAID",
    agent_chat_msg:
      "Halo Kak Salsa Aulia, kami lihat sebelumnya pernah ada 1 kendala kurir COD. Untuk pesanan Jam Tangan Rp350.000 ini mau coba pindah QRIS diskon ongkir Rp10.000?",
    buyer_chat_msg: "Maaf kemarin pas kurir datang lagi di luar kota. Oke deh saya bayar QRIS aja sekarang.",
    agent_summary_plain:
      "Berhasil konversi QRIS Lunas (menghindari potensi gagal kirim ongkir Rp34.000 ke Medan).",
    shipment: {
      decision_type: "OFFER_PREPAID",
      courier_name: "SiCepat REG (Sandbox)",
      waybill_number: "SC-2026-QRIS920",
      prepaid_payment_url: "https://app.sandbox.midtrans.com/snap/v2/vtweb/demo-ord-920",
      prepaid_discount_idr: 10000,
      prepaid_status: "PAID",
    },
  },
  {
    external_order_id: "ORD-921",
    store_name: "Nusantara Streetwear",
    customer_name: "Rendra Mahendra",
    phone_number: "081200002008",
    total_cod_orders: 0,
    cod_success_count: 0,
    cod_rto_count: 0,
    address_raw: "Perum Cibinong City dekat gerbang depan",
    district_name: "Cibinong",
    postal_code: "16911",
    geo_match_status: "PARTIAL",
    total_amount_idr: 445000,
    shipping_cost_est_idr: 24000,
    items: [{ sku: "BOMBER-OLV-L", name: "Jaket Bomber Canvas Olive L", qty: 1, price_idr: 445000 }],
    order_created_hour: 21,
    status: "AWAITING_BUYER",
    agent_chat_msg:
      "Halo Kak Rendra Mahendra, konfirmasi pesanan COD Jaket Bomber Canvas Olive L (Rp445.000). Boleh dibantu blok & nomor rumah di Perum Cibinong City? Bisa juga pindah QRIS dengan potongan ongkir Rp10.000.",
    agent_summary_plain:
      "Pembeli baru dengan nominal COD tinggi & patokan belum lengkap. Menunggu balasan verifikasi.",
  },

  // ================= SKENARIO 3: 10 ORDER FIKTIF / BLOKIR (HIGH, 70-100) =================
  {
    external_order_id: "ORD-904",
    store_name: "Nusantara Streetwear",
    customer_name: "Xyz Bos",
    phone_number: "081200009001",
    total_cod_orders: 2,
    cod_success_count: 0,
    cod_rto_count: 2,
    is_flagged: true,
    address_raw: "Desa Sukamaju dekat warung",
    district_name: "Sukamaju",
    postal_code: "40111",
    geo_match_status: "MISMATCH",
    total_amount_idr: 540000,
    shipping_cost_est_idr: 24000,
    items: [{ sku: "BUNDLE-JKT-2", name: "Paket 2x Jaket Parka Waterproof", qty: 1, price_idr: 540000 }],
    order_created_hour: 2,
    status: "NEEDS_APPROVAL",
    buyer_intent: "DENIES_ORDER",
    agent_chat_msg:
      "Halo, kami dari Nusantara Streetwear ingin konfirmasi pesanan COD Paket 2x Jaket Parka Rp540.000 ke Desa Sukamaju. Apakah benar Kakak melakukan pemesanan ini?",
    buyer_chat_msg: "Salah sambung, saya gak pesan apa2!",
    agent_summary_plain:
      "BAHAYA TINGGI (Skor 100): Nomor sudah 2x gagal COD, alamat & kode pos tidak cocok, nama tidak wajar, dipesan pukul 02:40 WIB, dan pembeli mengaku salah sambung. Sangat disarankan TOLAK PESANAN (hemat ongkir bolak-balik Rp48.000).",
  },
  {
    external_order_id: "ORD-922",
    store_name: "Nusantara Streetwear",
    customer_name: "asdfg",
    phone_number: "081200009002",
    total_cod_orders: 0,
    cod_success_count: 0,
    cod_rto_count: 0,
    address_raw: "Pinggir jalan raya Rancaekek",
    district_name: "Rancaekek",
    postal_code: "12190",
    geo_match_status: "MISMATCH",
    total_amount_idr: 495000,
    shipping_cost_est_idr: 26000,
    items: [{ sku: "SEPATU-RUN-43", name: "Sepatu Running Carbon 43", qty: 1, price_idr: 495000 }],
    order_created_hour: 3,
    status: "NEEDS_APPROVAL",
    buyer_intent: "EVASIVE_UNCERTAIN",
    agent_chat_msg:
      "Halo Kak, konfirmasi pesanan COD Sepatu Running Carbon 43 senilai Rp495.000. Alamat tertulis Rancaekek tetapi kode pos Jakarta Selatan. Boleh konfirmasi alamat lengkapnya?",
    buyer_chat_msg: "Gatau ah liat nanti aja pas kurir datang",
    agent_summary_plain:
      "Indikasi order iseng/fiktif: nama penerima acak ('asdfg'), alamat & kode pos tidak cocok, masuk Zona Merah Rancaekek, dipesan jam 03:00 WIB, dan balasan pembeli menghindar.",
  },
  {
    external_order_id: "ORD-923",
    store_name: "Herbal Nusantara D2C",
    customer_name: "Bos Ku",
    phone_number: "081200009003",
    total_cod_orders: 0,
    cod_success_count: 0,
    cod_rto_count: 0,
    recent_orders_15m: 3,
    address_raw: "Dekat masjid Babelan",
    district_name: "Babelan",
    postal_code: "17610",
    geo_match_status: "PARTIAL",
    total_amount_idr: 410000,
    shipping_cost_est_idr: 24000,
    items: [{ sku: "HERBAL-SLIM-2", name: "Paket Pelangsing Herbal 2 Botol", qty: 1, price_idr: 410000 }],
    order_created_hour: 2,
    status: "NEEDS_APPROVAL",
    agent_chat_msg:
      "Halo Kak, kami mendeteksi 3 pesanan berulang dalam 10 menit dari nomor ini. Mohon konfirmasi apakah pesanan Paket Pelangsing Herbal Rp410.000 benar ingin dikirim?",
    agent_summary_plain:
      "Pesan Berulang Mencurigakan (3 order dalam 10 menit jam 02:30 WIB), nama tidak wajar ('Bos Ku'), wilayah Zona Merah Babelan, tanpa nomor rumah.",
  },
  {
    external_order_id: "ORD-924",
    store_name: "Herbal Nusantara D2C",
    customer_name: "Bos Ku",
    phone_number: "081200009003",
    total_cod_orders: 0,
    cod_success_count: 0,
    cod_rto_count: 0,
    recent_orders_15m: 3,
    address_raw: "Dekat masjid Babelan",
    district_name: "Babelan",
    postal_code: "17610",
    geo_match_status: "PARTIAL",
    total_amount_idr: 410000,
    shipping_cost_est_idr: 24000,
    items: [{ sku: "HERBAL-SLIM-2", name: "Paket Pelangsing Herbal 2 Botol", qty: 1, price_idr: 410000 }],
    order_created_hour: 2,
    status: "REJECTED",
    buyer_intent: "UNRESPONSIVE",
    agent_summary_plain: "Duplikat velocity spam dini hari dari nomor 081200009003. Ditolak untuk mengamankan stok & ongkir.",
    shipment: {
      decision_type: "REJECT_ORDER",
      prepaid_status: "NONE",
    },
  },
  {
    external_order_id: "ORD-925",
    store_name: "Herbal Nusantara D2C",
    customer_name: "Bos Ku",
    phone_number: "081200009003",
    total_cod_orders: 0,
    cod_success_count: 0,
    cod_rto_count: 0,
    recent_orders_15m: 3,
    address_raw: "Dekat masjid Babelan",
    district_name: "Babelan",
    postal_code: "17610",
    geo_match_status: "PARTIAL",
    total_amount_idr: 410000,
    shipping_cost_est_idr: 24000,
    items: [{ sku: "HERBAL-SLIM-2", name: "Paket Pelangsing Herbal 2 Botol", qty: 1, price_idr: 410000 }],
    order_created_hour: 2,
    status: "REJECTED",
    buyer_intent: "UNRESPONSIVE",
    agent_summary_plain: "Bagian dari serangan velocity spam 3 order berulang pukul 02:30 WIB. Sudah ditolak seller.",
    shipment: {
      decision_type: "REJECT_ORDER",
      prepaid_status: "NONE",
    },
  },
  {
    external_order_id: "ORD-926",
    store_name: "Nusantara Streetwear",
    customer_name: "Dedi Kurnia",
    phone_number: "081200009004",
    total_cod_orders: 3,
    cod_success_count: 1,
    cod_rto_count: 2,
    is_flagged: true,
    address_raw: "Dekat pasar lama Bantar Gebang",
    district_name: "Bantar Gebang",
    postal_code: "17151",
    geo_match_status: "PARTIAL",
    total_amount_idr: 330000,
    shipping_cost_est_idr: 22000,
    items: [{ sku: "VEST-TECH-BLK", name: "Rompi Vest Tactical Hitam", qty: 1, price_idr: 330000 }],
    order_created_hour: 15,
    status: "REJECTED",
    buyer_intent: "DENIES_ORDER",
    agent_chat_msg:
      "Halo Kak Dedi, konfirmasi pesanan COD Rompi Vest Tactical Rp330.000 ke Bantar Gebang. Mohon patokan rumah lengkapnya ya.",
    buyer_chat_msg: "Batalin aja deh gak jadi beli",
    agent_summary_plain:
      "Riwayat 2x gagal COD (67% RTO), berada di Zona Merah Bantar Gebang, dan pembeli membatalkan pesanan via chat. Ongkir bolak-balik Rp44.000 terselamatkan.",
    shipment: {
      decision_type: "REJECT_ORDER",
      prepaid_status: "NONE",
    },
  },
  {
    external_order_id: "ORD-927",
    store_name: "Aksesoris Lokal ID",
    customer_name: "Krzpt",
    phone_number: "081200009005",
    total_cod_orders: 0,
    cod_success_count: 0,
    cod_rto_count: 0,
    address_raw: "Sebelah indomaret cikarang",
    district_name: "Cikarang Utara",
    postal_code: "60111",
    geo_match_status: "MISMATCH",
    total_amount_idr: 610000,
    shipping_cost_est_idr: 25000,
    items: [{ sku: "SMARTW-PRO-2", name: "Smartwatch AMOLED GPS Series 2", qty: 1, price_idr: 610000 }],
    order_created_hour: 1,
    status: "AWAITING_BUYER",
    agent_chat_msg:
      "Halo Kak, konfirmasi pesanan COD Smartwatch AMOLED Rp610.000. Alamat tertulis Cikarang Utara tetapi kode pos Surabaya (60111). Mohon konfirmasi alamat asli dan nama penerima ya.",
    agent_summary_plain:
      "Risiko Sangat Tinggi: Nama tanpa huruf vokal ('Krzpt'), alamat Cikarang tapi kode pos Surabaya, Zona Merah, nominal tinggi Rp610.000 jam 01:00 WIB.",
  },
  {
    external_order_id: "ORD-928",
    store_name: "Nusantara Streetwear",
    customer_name: "Riko Pratama",
    phone_number: "081200009006",
    total_cod_orders: 4,
    cod_success_count: 1,
    cod_rto_count: 3,
    is_flagged: true,
    address_raw: "Dekat pangkalan ojek Teluknaga",
    district_name: "Teluknaga",
    postal_code: "15510",
    geo_match_status: "PARTIAL",
    total_amount_idr: 285000,
    shipping_cost_est_idr: 24000,
    items: [{ sku: "CARGO-ARM-32", name: "Celana Cargo Ripstop Army 32", qty: 1, price_idr: 285000 }],
    order_created_hour: 22,
    status: "REJECTED",
    agent_summary_plain:
      "Nomor berisiko berat (3x gagal COD dari 4 transaksi) di wilayah Zona Merah Teluknaga. Ditolak seller untuk menghemat ongkir Rp48.000.",
    shipment: {
      decision_type: "REJECT_ORDER",
      prepaid_status: "NONE",
    },
  },
  {
    external_order_id: "ORD-929",
    store_name: "Herbal Nusantara D2C",
    customer_name: "Aaaabbb",
    phone_number: "081200009007",
    total_cod_orders: 2,
    cod_success_count: 0,
    cod_rto_count: 2,
    is_flagged: true,
    address_raw: "Kampung Baru dekat jembatan",
    district_name: "Sukamaju",
    postal_code: "50241",
    geo_match_status: "MISMATCH",
    total_amount_idr: 340000,
    shipping_cost_est_idr: 26000,
    items: [{ sku: "COLLAGEN-BOX-2", name: "Minuman Kolagen Beauty 2 Box", qty: 1, price_idr: 340000 }],
    order_created_hour: 4,
    status: "REJECTED",
    buyer_intent: "DENIES_ORDER",
    agent_summary_plain:
      "Nama acak berulang, 2x gagal COD, alamat tidak cocok kode pos, jam 04:00 WIB. Ditolak seller.",
    shipment: {
      decision_type: "REJECT_ORDER",
      prepaid_status: "NONE",
    },
  },
  {
    external_order_id: "ORD-930",
    store_name: "Nusantara Streetwear",
    customer_name: "Asep Sunandar",
    phone_number: "081200009008",
    total_cod_orders: 0,
    cod_success_count: 0,
    cod_rto_count: 0,
    address_raw: "Depan kantor pos Parung Panjang",
    district_name: "Parung Panjang",
    postal_code: "80361",
    geo_match_status: "MISMATCH",
    total_amount_idr: 375000,
    shipping_cost_est_idr: 25000,
    items: [{ sku: "WINDBREAK-NVY-L", name: "Jaket Windbreaker Navy L", qty: 1, price_idr: 375000 }],
    order_created_hour: 2,
    status: "NEEDS_APPROVAL",
    buyer_intent: "UNRESPONSIVE",
    agent_chat_msg:
      "Halo Kak Asep Sunandar, konfirmasi pesanan COD Jaket Windbreaker Navy L Rp375.000. Alamat Parung Panjang tidak cocok dengan kode pos 80361 (Kuta Bali). Mohon konfirmasi alamat asli.",
    agent_summary_plain:
      "Alamat Parung Panjang (Zona Merah) tidak cocok kode pos Bali (80361), pembeli baru nominal tinggi jam 02:00 WIB, dan tidak merespons chat verifikasi. Disarankan Tolak Pesanan.",
  },
];

async function main() {
  console.log("Menyiapkan seed data sintetis CODGuard (30 pesanan + 25 profil pembeli)...");

  // 1. Default Agent Settings
  await prisma.agentSetting.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      chat_threshold_score: 40,
      new_buyer_cod_limit_idr: 300000,
      prepaid_discount_idr: 10000,
      red_zones_json: DEFAULT_RED_ZONE_DISTRICTS,
      store_webhook_callback_url: "https://toko-nusantara-demo.vercel.app/api/codguard-callback",
    },
  });

  // 2. Bersihkan data lama agar seed idempoten
  await prisma.shipment.deleteMany();
  await prisma.verificationMessage.deleteMany();
  await prisma.agentRun.deleteMany();
  await prisma.order.deleteMany();
  await prisma.buyerProfile.deleteMany();

  // 3. Upsert Buyer Profiles (25 profil unik — beberapa nomor dipakai oleh velocity spam)
  const uniqueProfiles = new Map<string, SeedOrderSpec>();
  for (const spec of SEED_ORDERS) {
    if (!uniqueProfiles.has(spec.phone_number)) {
      uniqueProfiles.set(spec.phone_number, spec);
    }
  }

  for (const spec of uniqueProfiles.values()) {
    await prisma.buyerProfile.create({
      data: {
        phone_number: spec.phone_number,
        display_name_last: spec.customer_name,
        total_cod_orders: spec.total_cod_orders,
        cod_success_count: spec.cod_success_count,
        cod_rto_count: spec.cod_rto_count,
        is_flagged: Boolean(spec.is_flagged),
        last_order_at: new Date(),
      },
    });
  }

  // 4. Insert 30 Orders + Agent Runs + Verification Messages + Shipments
  for (let i = 0; i < SEED_ORDERS.length; i++) {
    const spec = SEED_ORDERS[i];
    const postalRef = LOCAL_POSTAL_CODE_DIRECTORY[spec.postal_code];
    const breakdown = computeDeterministicRiskScore({
      total_cod_orders: spec.total_cod_orders,
      cod_success_count: spec.cod_success_count,
      cod_rto_count: spec.cod_rto_count,
      recent_orders_15m: spec.recent_orders_15m ?? 0,
      address_raw: spec.address_raw,
      district_name: spec.district_name,
      geo_match_status: spec.geo_match_status,
      customer_name: spec.customer_name,
      total_amount_idr: spec.total_amount_idr,
      order_created_hour: spec.order_created_hour,
      buyer_intent: spec.buyer_intent ?? null,
    });

    const createdAt = new Date(Date.now() - (SEED_ORDERS.length - i) * 7 * 60 * 1000);

    const order = await prisma.order.create({
      data: {
        external_order_id: spec.external_order_id,
        store_name: spec.store_name,
        customer_name: spec.customer_name,
        phone_number: spec.phone_number,
        address_raw: spec.address_raw,
        district_name: spec.district_name,
        postal_code: spec.postal_code,
        geo_lat: postalRef?.lat ?? -6.3738,
        geo_lng: postalRef?.lng ?? 106.8204,
        geo_match_status: spec.geo_match_status,
        total_amount_idr: spec.total_amount_idr,
        shipping_cost_est_idr: spec.shipping_cost_est_idr,
        items_json: spec.items,
        callback_url: "https://toko-nusantara-demo.vercel.app/api/codguard-callback",
        risk_score: breakdown.total_score,
        risk_level: breakdown.risk_level,
        risk_breakdown_json: breakdown as unknown as object,
        status: spec.status,
        agent_recommendation: breakdown.recommended_action,
        agent_summary_plain: spec.agent_summary_plain,
        order_created_hour: spec.order_created_hour,
        created_at: createdAt,
      },
    });

    // Seed Agent Execution Trace (Tool 1 -> Tool 5)
    const runs: Prisma.AgentRunCreateManyInput[] = [
      {
        order_id: order.id,
        step_number: 1,
        thought_summary: `Memeriksa riwayat COD nomor ${spec.phone_number}: ${spec.cod_success_count}x sukses, ${spec.cod_rto_count}x gagal COD.`,
        tool_name: "get_buyer_history",
        tool_input_json: { phone_number: spec.phone_number, order_id: order.id },
        tool_output_json: {
          total_cod_orders: spec.total_cod_orders,
          cod_success_count: spec.cod_success_count,
          cod_rto_count: spec.cod_rto_count,
          recent_orders_15m: spec.recent_orders_15m ?? 0,
        },
        duration_ms: 145,
      },
      {
        order_id: order.id,
        step_number: 2,
        thought_summary: `Memvalidasi alamat & kode pos ${spec.postal_code} (${spec.district_name}): status ${spec.geo_match_status}.`,
        tool_name: "validate_address_geo",
        tool_input_json: { address_raw: spec.address_raw, postal_code: spec.postal_code },
        tool_output_json: {
          geo_match_status: spec.geo_match_status,
          district: spec.district_name,
          lat: postalRef?.lat ?? -6.3738,
          lng: postalRef?.lng ?? 106.8204,
          source: "local_postal_fallback",
        },
        duration_ms: 310,
      },
      {
        order_id: order.id,
        step_number: 3,
        thought_summary: `Menghitung skor risiko 4 sinyal deterministik: ${breakdown.total_score}/100 (${breakdown.risk_level}).`,
        tool_name: "compute_risk_score",
        tool_input_json: { order_id: order.id },
        tool_output_json: {
          risk_score: breakdown.total_score,
          risk_level: breakdown.risk_level,
          recommended_action: breakdown.recommended_action,
        },
        duration_ms: 42,
      },
    ];

    if (spec.agent_chat_msg) {
      runs.push({
        order_id: order.id,
        step_number: 4,
        thought_summary: "Skor risiko >= 40, mengirim pesan konfirmasi personal ke Simulator HP Pembeli.",
        tool_name: "send_verification_chat",
        tool_input_json: { order_id: order.id, channel: "WEB_SIMULATOR" },
        tool_output_json: { sent: true, channel: "WEB_SIMULATOR" },
        duration_ms: 215,
      });
    }

    if (spec.status !== "AWAITING_BUYER") {
      runs.push({
        order_id: order.id,
        step_number: runs.length + 1,
        thought_summary: `Mengunci status di Gerbang HITL dengan rekomendasi ${breakdown.recommended_action}. Agen berhenti total menunggu keputusan seller.`,
        tool_name: "finalize_recommendation",
        tool_input_json: {
          order_id: order.id,
          recommendation: breakdown.recommended_action,
        },
        tool_output_json: {
          locked_status: "NEEDS_APPROVAL",
          recommendation: breakdown.recommended_action,
        },
        duration_ms: 88,
      });
    }

    await prisma.agentRun.createMany({ data: runs });

    // Seed Chat Verification Messages
    if (spec.agent_chat_msg) {
      await prisma.verificationMessage.create({
        data: {
          order_id: order.id,
          sender: "AGENT",
          channel: "WEB_SIMULATOR",
          message_text: spec.agent_chat_msg,
        },
      });
    }
    if (spec.buyer_chat_msg) {
      await prisma.verificationMessage.create({
        data: {
          order_id: order.id,
          sender: "BUYER",
          channel: "WEB_SIMULATOR",
          message_text: spec.buyer_chat_msg,
          intent_analysis_json: {
            intent: spec.buyer_intent ?? "COOPERATIVE_CONFIRMED",
            confidence: 0.94,
            score_delta: breakdown.signal_4_buyer_response.score,
            plain_note: breakdown.signal_4_buyer_response.reason ?? "Balasan pembeli berhasil dianalisis.",
          },
        },
      });
    }

    // Seed Shipments (for already decided orders)
    if (spec.shipment) {
      const createdShipment = await prisma.shipment.create({
        data: {
          order_id: order.id,
          decision_type: spec.shipment.decision_type,
          courier_name: spec.shipment.courier_name ?? null,
          waybill_number: spec.shipment.waybill_number ?? null,
          label_pdf_url: null,
          prepaid_payment_url: spec.shipment.prepaid_payment_url ?? null,
          prepaid_discount_idr: spec.shipment.prepaid_discount_idr ?? 0,
          prepaid_status: spec.shipment.prepaid_status ?? "NONE",
          idempotency_key: `seed_${spec.external_order_id}`,
          approved_by: "Admin Demo Seller",
        },
      });

      if (createdShipment.waybill_number) {
        await prisma.shipment.update({
          where: { id: createdShipment.id },
          data: {
            label_pdf_url: `/api/shipments/${createdShipment.id}/label`,
          },
        });
      }
    }
  }

  console.log(
    `Seed selesai! ${uniqueProfiles.size} profil pembeli & ${SEED_ORDERS.length} pesanan sintetis berhasil dibuat.`
  );
}

main()
  .catch((e) => {
    console.error("Gagal menjalankan seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
