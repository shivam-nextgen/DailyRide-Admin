'use client';

import { useEffect, useMemo } from 'react';
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  Polygon,
  useMap,
} from 'react-leaflet';
import L, { type LatLngExpression, type LatLngBoundsExpression } from 'leaflet';

// Use inline SVG pin icon to avoid missing default marker PNG paths in Next.js builds.
const pinIcon = L.divIcon({
  className: 'dr-sos-marker',
  html: `<div style="width:18px;height:18px;border-radius:9999px;background:#dc2626;border:3px solid #ffffff;box-shadow:0 2px 8px rgba(0,0,0,0.4);"></div>`,
  iconSize: [18, 18],
  iconAnchor: [9, 9],
});

export interface MapMarkerPin {
  id: string;
  lat: number;
  lng: number;
  label?: string;
}

export interface GeoJsonPolygonData {
  type: 'Polygon' | 'MultiPolygon';
  coordinates: unknown[];
}

export interface MapPreviewProps {
  markers?: MapMarkerPin[];
  geoJson?: GeoJsonPolygonData | null;
  center?: [number, number];
  zoom?: number;
  heightClassName?: string;
}

/** Converts GeoJSON `[lng, lat]` rings to Leaflet `[lat, lng]` polygon arrays. */
function extractLeafletPolygons(geoJson: GeoJsonPolygonData | null | undefined): LatLngExpression[][][] {
  if (!geoJson || !Array.isArray(geoJson.coordinates)) return [];

  const toLatLng = (pair: unknown): LatLngExpression | null => {
    if (!Array.isArray(pair) || pair.length < 2) return null;
    const lng = Number(pair[0]);
    const lat = Number(pair[1]);
    if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
    return [lat, lng];
  };

  const parseRings = (ringsRaw: unknown): LatLngExpression[][] => {
    if (!Array.isArray(ringsRaw)) return [];
    const rings: LatLngExpression[][] = [];
    for (const ringRaw of ringsRaw) {
      if (!Array.isArray(ringRaw)) continue;
      const ring: LatLngExpression[] = [];
      for (const coord of ringRaw) {
        const pt = toLatLng(coord);
        if (pt) ring.push(pt);
      }
      if (ring.length >= 3) rings.push(ring);
    }
    return rings;
  };

  if (geoJson.type === 'Polygon') {
    const poly = parseRings(geoJson.coordinates);
    return poly.length > 0 ? [poly] : [];
  }

  const polys: LatLngExpression[][][] = [];
  for (const polyRaw of geoJson.coordinates) {
    const poly = parseRings(polyRaw);
    if (poly.length > 0) polys.push(poly);
  }
  return polys;
}

function FitBoundsHelper({
  bounds,
  fallbackCenter,
  fallbackZoom,
}: {
  bounds: LatLngBoundsExpression | null;
  fallbackCenter: [number, number];
  fallbackZoom: number;
}) {
  const map = useMap();

  useEffect(() => {
    if (bounds) {
      try {
        map.fitBounds(bounds, { padding: [24, 24], maxZoom: 15 });
        return;
      } catch {
        // Fallback below
      }
    }
    map.setView(fallbackCenter, fallbackZoom);
  }, [map, bounds, fallbackCenter, fallbackZoom]);

  return null;
}

export default function MapPreviewClient({
  markers = [],
  geoJson = null,
  center = [21.1702, 72.8311], // Surat default
  zoom = 12,
  heightClassName = 'h-72',
}: MapPreviewProps) {
  const polygons = useMemo(() => extractLeafletPolygons(geoJson), [geoJson]);

  const bounds = useMemo<LatLngBoundsExpression | null>(() => {
    const pts: [number, number][] = [];
    for (const m of markers) {
      if (Number.isFinite(m.lat) && Number.isFinite(m.lng)) {
        pts.push([m.lat, m.lng]);
      }
    }
    for (const poly of polygons) {
      for (const ring of poly) {
        for (const pt of ring) {
          if (Array.isArray(pt) && typeof pt[0] === 'number' && typeof pt[1] === 'number') {
            pts.push([pt[0], pt[1]]);
          }
        }
      }
    }
    if (pts.length === 0) return null;
    if (pts.length === 1 && pts[0]) {
      const [lat, lng] = pts[0];
      return [
        [lat - 0.01, lng - 0.01],
        [lat + 0.01, lng + 0.01],
      ];
    }
    return pts;
  }, [markers, polygons]);

  return (
    <div className={`w-full overflow-hidden rounded-md border ${heightClassName}`}>
      <MapContainer
        center={center}
        zoom={zoom}
        scrollWheelZoom
        className="h-full w-full"
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <FitBoundsHelper bounds={bounds} fallbackCenter={center} fallbackZoom={zoom} />
        {polygons.map((rings, idx) => (
          <Polygon
            key={idx}
            positions={rings}
            pathOptions={{
              color: '#059669',
              weight: 2,
              fillColor: '#10b981',
              fillOpacity: 0.2,
            }}
          />
        ))}
        {markers.map((marker) => (
          <Marker key={marker.id} position={[marker.lat, marker.lng]} icon={pinIcon}>
            {marker.label ? <Popup>{marker.label}</Popup> : null}
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
