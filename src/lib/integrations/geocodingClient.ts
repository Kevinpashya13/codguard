import {
  DEFAULT_RED_ZONE_DISTRICTS,
  LOCAL_POSTAL_CODE_DIRECTORY,
  isRedZoneDistrict,
} from "@/lib/risk/redZones";
import { GeoMatchStatus } from "@/types/codguard";

export interface GeocodingResult {
  geo_match_status: GeoMatchStatus;
  lat: number;
  lng: number;
  resolved_district: string;
  resolved_city: string;
  is_red_zone: boolean;
  matched_red_zone: string | null;
  source: "nominatim_live" | "local_postal_fallback";
  note: string;
}

function normalizeText(input: string): string {
  return input.toLowerCase().replace(/[^a-z0-9\s]/g, " ");
}

function evaluateAddressVsPostal(
  addressRaw: string,
  districtHint: string | null | undefined,
  postalDistrict: string,
  postalCity: string
): GeoMatchStatus {
  const haystack = normalizeText(`${addressRaw} ${districtHint ?? ""}`);
  const normDistrict = normalizeText(postalDistrict).trim();
  const normCity = normalizeText(postalCity).trim();

  // Cek apakah alamat menyebut kota/kecamatan lain yang jelas bertentangan dengan kode pos
  for (const ref of Object.values(LOCAL_POSTAL_CODE_DIRECTORY)) {
    const otherDistrict = normalizeText(ref.district).trim();
    const otherCity = normalizeText(ref.city).trim();
    if (
      otherDistrict !== normDistrict &&
      otherCity !== normCity &&
      otherDistrict.length > 4 &&
      haystack.includes(otherDistrict)
    ) {
      return "MISMATCH";
    }
  }

  const hasDistrictMatch = normDistrict.length > 2 && haystack.includes(normDistrict);
  const hasCityMatch = normCity.length > 2 && haystack.includes(normCity);
  const hasHouseNumber = /(no\.?\s*\d|rt\.?\s*\d|blok\s*[a-z0-9])/i.test(addressRaw);

  if ((hasDistrictMatch || hasCityMatch) && hasHouseNumber) {
    return "MATCHED";
  }
  if (hasDistrictMatch || hasCityMatch) {
    return "PARTIAL";
  }
  return "MISMATCH";
}

/**
 * Validasi alamat via Nominatim OpenStreetMap (timeout ketat 3.5 detik)
 * dengan fallback otomatis ke direktori kode pos lokal agar demo tidak pernah gagal/hang.
 */
export async function validateAddressGeocoding(params: {
  address_raw: string;
  postal_code: string;
  district_name?: string | null;
  red_zones?: string[];
}): Promise<GeocodingResult> {
  const { address_raw, postal_code, district_name, red_zones = DEFAULT_RED_ZONE_DISTRICTS } =
    params;

  const localRef = LOCAL_POSTAL_CODE_DIRECTORY[postal_code.trim()];
  const redZoneInfo = isRedZoneDistrict(
    address_raw,
    district_name || localRef?.district,
    red_zones
  );

  // 1. Coba Nominatim live API dengan timeout 3.5 detik
  try {
    const query = encodeURIComponent(`${postal_code} Indonesia`);
    const url = `https://nominatim.openstreetmap.org/search?q=${query}&format=json&addressdetails=1&limit=1`;
    const res = await fetch(url, {
      headers: {
        "User-Agent": "CODGuard-MVP/1.0 (TechLeague-GDGoC-IPB)",
        "Accept-Language": "id",
      },
      signal: AbortSignal.timeout(3500),
      cache: "no-store",
    });

    if (res.ok) {
      const items = (await res.json()) as Array<{
        lat: string;
        lon: string;
        display_name?: string;
        address?: {
          suburb?: string;
          city_district?: string;
          village?: string;
          city?: string;
          county?: string;
        };
      }>;

      if (items.length > 0) {
        const top = items[0];
        const resolvedDistrict =
          localRef?.district ||
          top.address?.city_district ||
          top.address?.suburb ||
          top.address?.village ||
          district_name ||
          "Tidak Diketahui";
        const resolvedCity =
          localRef?.city || top.address?.city || top.address?.county || "Indonesia";

        const matchStatus = evaluateAddressVsPostal(
          address_raw,
          district_name,
          resolvedDistrict,
          resolvedCity
        );

        return {
          geo_match_status: matchStatus,
          lat: Number.parseFloat(top.lat) || localRef?.lat || -6.2088,
          lng: Number.parseFloat(top.lon) || localRef?.lng || 106.8456,
          resolved_district: resolvedDistrict,
          resolved_city: resolvedCity,
          is_red_zone: redZoneInfo.isRedZone,
          matched_red_zone: redZoneInfo.matchedZone,
          source: "nominatim_live",
          note:
            matchStatus === "MATCHED"
              ? `Alamat cocok dengan kode pos ${postal_code} (${resolvedDistrict}, ${resolvedCity}).`
              : matchStatus === "PARTIAL"
                ? `Kode pos cocok (${resolvedDistrict}), namun patokan nomor rumah/RT belum lengkap.`
                : `Alamat & kode pos ${postal_code} (${resolvedDistrict}, ${resolvedCity}) tidak cocok.`,
        };
      }
    }
  } catch {
    // Fallback diam-diam ke kamus kode pos lokal dengan penanda jujur (QA-06)
  }

  // 2. Deterministic Local Postal Fallback
  if (localRef) {
    const matchStatus = evaluateAddressVsPostal(
      address_raw,
      district_name,
      localRef.district,
      localRef.city
    );
    return {
      geo_match_status: matchStatus,
      lat: localRef.lat,
      lng: localRef.lng,
      resolved_district: localRef.district,
      resolved_city: localRef.city,
      is_red_zone: redZoneInfo.isRedZone,
      matched_red_zone: redZoneInfo.matchedZone,
      source: "local_postal_fallback",
      note:
        matchStatus === "MATCHED"
          ? `[Fallback Lokal] Alamat cocok dengan kode pos ${postal_code} (${localRef.district}, ${localRef.city}).`
          : matchStatus === "PARTIAL"
            ? `[Fallback Lokal] Kode pos cocok (${localRef.district}), namun belum ada nomor rumah/RT.`
            : `[Fallback Lokal] Alamat tidak sesuai dengan wilayah kode pos ${postal_code} (${localRef.district}, ${localRef.city}).`,
    };
  }

  return {
    geo_match_status: "MISMATCH",
    lat: -6.2088,
    lng: 106.8456,
    resolved_district: district_name || "Tidak Terdaftar",
    resolved_city: "Tidak Terverifikasi",
    is_red_zone: redZoneInfo.isRedZone,
    matched_red_zone: redZoneInfo.matchedZone,
    source: "local_postal_fallback",
    note: `[Fallback Lokal] Kode pos ${postal_code} tidak dikenali atau tidak sesuai alamat.`,
  };
}
