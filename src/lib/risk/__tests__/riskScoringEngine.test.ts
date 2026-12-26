import { describe, expect, it } from "vitest";
import { computeDeterministicRiskScore } from "../riskScoringEngine";

describe("riskScoringEngine — 4-Signal Deterministic COD Risk Evaluation", () => {
  it("scores loyal returning buyer with complete address as LOW (<40) & APPROVE_COD", () => {
    const result = computeDeterministicRiskScore({
      total_cod_orders: 4,
      cod_success_count: 4,
      cod_rto_count: 0,
      recent_orders_15m: 0,
      address_raw: "Jl. Melati No. 14 RT 02 RW 05, Beji, Depok",
      district_name: "Beji",
      geo_match_status: "MATCHED",
      customer_name: "Rina Kusuma",
      total_amount_idr: 165000,
      order_created_hour: 13,
    });

    expect(result.total_score).toBeLessThan(40);
    expect(result.risk_level).toBe("LOW");
    expect(result.recommended_action).toBe("APPROVE_COD");
  });

  it("scores medium-risk new buyer (Budi Santoso) at 55 MEDIUM and lowers after REQUEST_PREPAID", () => {
    const initial = computeDeterministicRiskScore({
      total_cod_orders: 0,
      cod_success_count: 0,
      cod_rto_count: 0,
      recent_orders_15m: 0,
      address_raw: "Perum Griya Indah dekat masjid, Kec. Cibinong",
      district_name: "Cibinong",
      geo_match_status: "PARTIAL",
      customer_name: "Budi Santoso",
      total_amount_idr: 425000,
      order_created_hour: 14,
    });

    expect(initial.total_score).toBe(55);
    expect(initial.risk_level).toBe("MEDIUM");

    const afterReply = computeDeterministicRiskScore({
      total_cod_orders: 0,
      cod_success_count: 0,
      cod_rto_count: 0,
      recent_orders_15m: 0,
      address_raw: "Perum Griya Indah dekat masjid, Kec. Cibinong",
      district_name: "Cibinong",
      geo_match_status: "PARTIAL",
      customer_name: "Budi Santoso",
      total_amount_idr: 425000,
      order_created_hour: 14,
      buyer_intent: "REQUEST_PREPAID",
    });

    expect(afterReply.total_score).toBe(35);
    expect(afterReply.recommended_action).toBe("OFFER_PREPAID");
  });

  it("detects 10/10 synthetic fraud/fictitious COD scenarios with score >= 70 (KPI 100%)", () => {
    const fraudScenarios = [
      // 1. Repeat RTO + postal mismatch + suspicious name (#ORD-904)
      {
        total_cod_orders: 2,
        cod_success_count: 0,
        cod_rto_count: 2,
        recent_orders_15m: 0,
        address_raw: "Desa Sukamaju dekat warung",
        district_name: "Sukamaju",
        geo_match_status: "MISMATCH" as const,
        customer_name: "Xyz Bos",
        total_amount_idr: 540000,
        order_created_hour: 2,
      },
      // 2. High RTO history + incomplete address
      {
        total_cod_orders: 3,
        cod_success_count: 1,
        cod_rto_count: 2,
        recent_orders_15m: 0,
        address_raw: "Dekat pasar lama Bantar Gebang",
        district_name: "Bantar Gebang",
        geo_match_status: "PARTIAL" as const,
        customer_name: "Dedi Kurnia",
        total_amount_idr: 290000,
        order_created_hour: 15,
      },
      // 3. Random keyboard-mash name + mismatch + late night
      {
        total_cod_orders: 0,
        cod_success_count: 0,
        cod_rto_count: 0,
        recent_orders_15m: 0,
        address_raw: "Pinggir jalan raya",
        district_name: "Rancaekek",
        geo_match_status: "MISMATCH" as const,
        customer_name: "asdfg",
        total_amount_idr: 480000,
        order_created_hour: 3,
      },
      // 4. Velocity spam (3 orders in 10 mins at 02:30 WIB)
      {
        total_cod_orders: 0,
        cod_success_count: 0,
        cod_rto_count: 0,
        recent_orders_15m: 3,
        address_raw: "Dekat masjid Babelan",
        district_name: "Babelan",
        geo_match_status: "PARTIAL" as const,
        customer_name: "Bos Ku",
        total_amount_idr: 390000,
        order_created_hour: 2,
      },
      // 5. Buyer denies order on grey transaction
      {
        total_cod_orders: 0,
        cod_success_count: 0,
        cod_rto_count: 0,
        recent_orders_15m: 0,
        address_raw: "Perum Puri Indah dekat taman",
        district_name: "Cileungsi",
        geo_match_status: "PARTIAL" as const,
        customer_name: "Hendra Wijaya",
        total_amount_idr: 410000,
        order_created_hour: 20,
        buyer_intent: "DENIES_ORDER" as const,
      },
      // 6. Repeat RTO + velocity spam
      {
        total_cod_orders: 4,
        cod_success_count: 1,
        cod_rto_count: 3,
        recent_orders_15m: 2,
        address_raw: "Jl. Raya Teluknaga No. 5 RT 01",
        district_name: "Teluknaga",
        geo_match_status: "MATCHED" as const,
        customer_name: "Riko Pratama",
        total_amount_idr: 250000,
        order_created_hour: 11,
      },
      // 7. No vowels dummy name + postal mismatch + new buyer high amount
      {
        total_cod_orders: 0,
        cod_success_count: 0,
        cod_rto_count: 0,
        recent_orders_15m: 0,
        address_raw: "Sebelah indomaret cikarang",
        district_name: "Cikarang Utara",
        geo_match_status: "MISMATCH" as const,
        customer_name: "Krzpt",
        total_amount_idr: 610000,
        order_created_hour: 1,
      },
      // 8. Unresponsive buyer with postal mismatch
      {
        total_cod_orders: 0,
        cod_success_count: 0,
        cod_rto_count: 0,
        recent_orders_15m: 0,
        address_raw: "Depan kantor pos parung",
        district_name: "Parung Panjang",
        geo_match_status: "MISMATCH" as const,
        customer_name: "Asep Sunandar",
        total_amount_idr: 375000,
        order_created_hour: 16,
        buyer_intent: "UNRESPONSIVE" as const,
      },
      // 9. Evasive buyer + red zone + late night + high COD
      {
        total_cod_orders: 0,
        cod_success_count: 0,
        cod_rto_count: 0,
        recent_orders_15m: 0,
        address_raw: "Dekat lapangan bola Rancaekek",
        district_name: "Rancaekek",
        geo_match_status: "PARTIAL" as const,
        customer_name: "Yogi Saputra",
        total_amount_idr: 520000,
        order_created_hour: 3,
        buyer_intent: "EVASIVE_UNCERTAIN" as const,
      },
      // 10. Repeated characters name + 2x RTO + red zone
      {
        total_cod_orders: 2,
        cod_success_count: 0,
        cod_rto_count: 2,
        recent_orders_15m: 0,
        address_raw: "Kampung Baru dekat jembatan",
        district_name: "Sukamaju",
        geo_match_status: "MISMATCH" as const,
        customer_name: "Aaaabbb",
        total_amount_idr: 340000,
        order_created_hour: 4,
      },
    ];

    for (const [idx, scenario] of fraudScenarios.entries()) {
      const res = computeDeterministicRiskScore(scenario);
      expect(res.total_score, `Fraud scenario #${idx + 1} must score >= 70`).toBeGreaterThanOrEqual(70);
      expect(res.risk_level).toBe("HIGH");
      expect(res.recommended_action).toBe("REJECT_ORDER");
    }
  });
});
