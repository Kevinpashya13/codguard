"use client";

import React, { useEffect, useRef } from "react";
import L from "leaflet";
import { MapPin, AlertTriangle, CheckCircle2 } from "lucide-react";

interface GeoMiniMapProps {
  lat: number | null;
  lng: number | null;
  addressRaw: string;
  postalCode: string;
  districtName: string | null;
  geoMatchStatus: string;
}

export default function GeoMiniMap({
  lat,
  lng,
  addressRaw,
  postalCode,
  districtName,
  geoMatchStatus,
}: GeoMiniMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<L.Map | null>(null);

  const safeLat = lat ?? -6.3738;
  const safeLng = lng ?? 106.8204;

  useEffect(() => {
    if (!containerRef.current) return;

    if (mapRef.current) {
      mapRef.current.remove();
      mapRef.current = null;
    }

    const map = L.map(containerRef.current, {
      center: [safeLat, safeLng],
      zoom: 13,
      zoomControl: false,
      attributionControl: false,
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 18,
    }).addTo(map);

    const markerColor =
      geoMatchStatus === "MISMATCH"
        ? "#C84B31"
        : geoMatchStatus === "MATCHED"
          ? "#157F5E"
          : "#B4690E";

    L.circleMarker([safeLat, safeLng], {
      radius: 9,
      fillColor: markerColor,
      color: "#ffffff",
      weight: 3,
      opacity: 1,
      fillOpacity: 0.95,
    })
      .addTo(map)
      .bindPopup(
        `<strong>${districtName || "Titik Kode Pos"} (${postalCode})</strong><br/>${addressRaw.slice(0, 70)}`
      );

    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
    };
  }, [safeLat, safeLng, addressRaw, postalCode, districtName, geoMatchStatus]);

  const isMismatch = geoMatchStatus === "MISMATCH";
  const isMatched = geoMatchStatus === "MATCHED";

  return (
    <div className="bg-white rounded-xl border border-slate-200 shadow-sm overflow-hidden">
      <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between bg-slate-50/70">
        <div className="flex items-center gap-2">
          <MapPin className="w-4 h-4 text-tealop" />
          <h3 className="text-xs font-bold uppercase tracking-wide text-navy">
            Validasi Lokasi & Kode Pos
          </h3>
        </div>
        <span
          className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
            isMismatch
              ? "bg-terracotta-soft text-terracotta"
              : isMatched
                ? "bg-emeraldop-soft text-emeraldop"
                : "bg-amberop-soft text-amberop"
          }`}
        >
          {isMismatch ? (
            <>
              <AlertTriangle className="w-3 h-3" />
              Alamat & Kode Pos Tidak Cocok
            </>
          ) : isMatched ? (
            <>
              <CheckCircle2 className="w-3 h-3" />
              Cocok ({postalCode})
            </>
          ) : (
            <>Kecocokan Parsial ({postalCode})</>
          )}
        </span>
      </div>

      <div ref={containerRef} className="h-44 w-full z-0" />

      <div className="px-4 py-2.5 text-xs text-slate-600 flex items-center justify-between bg-slate-50 border-t border-slate-200">
        <span className="truncate">Kecamatan: {districtName || "-"}</span>
        <span className="font-mono-num text-slate-500">
          {safeLat.toFixed(4)}, {safeLng.toFixed(4)}
        </span>
      </div>
    </div>
  );
}
