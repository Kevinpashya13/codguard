export interface PostalCodeRef {
  postal_code: string;
  district: string;
  city: string;
  province: string;
  lat: number;
  lng: number;
}

/**
 * Daftar kecamatan zona merah historis (RTO > 30%) untuk simulasi deterministik MVP.
 * Dapat diperbarui secara dinamis oleh seller melalui halaman /settings.
 */
export const DEFAULT_RED_ZONE_DISTRICTS: string[] = [
  "Sukamaju",
  "Bantar Gebang",
  "Rancaekek",
  "Babelan",
  "Teluknaga",
  "Cikarang Utara",
  "Parung Panjang",
  "Cileungsi",
];

/**
 * Kamus kode pos lokal Indonesia sebagai fallback deterministik anti-timeout
 * apabila Nominatim API lambat (> 3.5 detik) atau terkena rate-limit saat demo.
 */
export const LOCAL_POSTAL_CODE_DIRECTORY: Record<string, PostalCodeRef> = {
  "16421": { postal_code: "16421", district: "Beji", city: "Depok", province: "Jawa Barat", lat: -6.3738, lng: 106.8204 },
  "16424": { postal_code: "16424", district: "Beji", city: "Depok", province: "Jawa Barat", lat: -6.3645, lng: 106.8271 },
  "16911": { postal_code: "16911", district: "Cibinong", city: "Bogor", province: "Jawa Barat", lat: -6.4816, lng: 106.854 },
  "16680": { postal_code: "16680", district: "Dramaga", city: "Bogor", province: "Jawa Barat", lat: -6.5569, lng: 106.7305 },
  "16820": { postal_code: "16820", district: "Cileungsi", city: "Bogor", province: "Jawa Barat", lat: -6.3955, lng: 106.9602 },
  "16360": { postal_code: "16360", district: "Parung Panjang", city: "Bogor", province: "Jawa Barat", lat: -6.3489, lng: 106.5644 },
  "12190": { postal_code: "12190", district: "Kebayoran Baru", city: "Jakarta Selatan", province: "DKI Jakarta", lat: -6.2248, lng: 106.8091 },
  "12730": { postal_code: "12730", district: "Mampang Prapatan", city: "Jakarta Selatan", province: "DKI Jakarta", lat: -6.2564, lng: 106.8178 },
  "11470": { postal_code: "11470", district: "Grogol Petamburan", city: "Jakarta Barat", province: "DKI Jakarta", lat: -6.1672, lng: 106.7891 },
  "13220": { postal_code: "13220", district: "Pulo Gadung", city: "Jakarta Timur", province: "DKI Jakarta", lat: -6.1971, lng: 106.8835 },
  "14240": { postal_code: "14240", district: "Kelapa Gading", city: "Jakarta Utara", province: "DKI Jakarta", lat: -6.1586, lng: 106.9056 },
  "17151": { postal_code: "17151", district: "Bantar Gebang", city: "Bekasi", province: "Jawa Barat", lat: -6.3144, lng: 106.9892 },
  "17610": { postal_code: "17610", district: "Babelan", city: "Bekasi", province: "Jawa Barat", lat: -6.1823, lng: 107.0372 },
  "17530": { postal_code: "17530", district: "Cikarang Utara", city: "Bekasi", province: "Jawa Barat", lat: -6.2615, lng: 107.1528 },
  "15310": { postal_code: "15310", district: "Serpong", city: "Tangerang Selatan", province: "Banten", lat: -6.3016, lng: 106.6644 },
  "15510": { postal_code: "15510", district: "Teluknaga", city: "Tangerang", province: "Banten", lat: -6.0824, lng: 106.6431 },
  "40111": { postal_code: "40111", district: "Sumur Bandung", city: "Bandung", province: "Jawa Barat", lat: -6.9175, lng: 107.6191 },
  "40132": { postal_code: "40132", district: "Coblong", city: "Bandung", province: "Jawa Barat", lat: -6.8915, lng: 107.6107 },
  "40394": { postal_code: "40394", district: "Rancaekek", city: "Bandung", province: "Jawa Barat", lat: -6.9606, lng: 107.7689 },
  "50241": { postal_code: "50241", district: "Semarang Selatan", city: "Semarang", province: "Jawa Tengah", lat: -6.9932, lng: 107.4203 },
  "55281": { postal_code: "55281", district: "Depok Sleman", city: "Sleman", province: "DI Yogyakarta", lat: -7.7642, lng: 110.3892 },
  "60111": { postal_code: "60111", district: "Sukolilo", city: "Surabaya", province: "Jawa Timur", lat: -7.2852, lng: 112.7947 },
  "60293": { postal_code: "60293", district: "Rungkut", city: "Surabaya", province: "Jawa Timur", lat: -7.3204, lng: 112.7801 },
  "80361": { postal_code: "80361", district: "Kuta", city: "Badung", province: "Bali", lat: -8.7185, lng: 115.1686 },
  "20112": { postal_code: "20112", district: "Medan Barat", city: "Medan", province: "Sumatera Utara", lat: 3.5952, lng: 98.6722 },
};

export function isRedZoneDistrict(
  addressRaw: string,
  districtName?: string | null,
  customRedZones: string[] = DEFAULT_RED_ZONE_DISTRICTS
): { isRedZone: boolean; matchedZone: string | null } {
  const haystack = `${addressRaw} ${districtName ?? ""}`.toLowerCase();
  for (const zone of customRedZones) {
    if (zone.trim() && haystack.includes(zone.toLowerCase().trim())) {
      return { isRedZone: true, matchedZone: zone };
    }
  }
  return { isRedZone: false, matchedZone: null };
}
