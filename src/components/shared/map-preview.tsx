'use client';

import dynamic from 'next/dynamic';
import { BikeLoader } from './bike-loader';
import type { MapPreviewProps } from './map-preview-client';

const MapPreviewDynamic = dynamic(() => import('./map-preview-client'), {
  ssr: false,
  loading: () => (
    <div className="flex h-72 w-full items-center justify-center rounded-md border bg-card p-6">
      <div className="w-full max-w-sm">
        <BikeLoader slogan="Plotting the route…" />
      </div>
    </div>
  ),
});

export function MapPreview(props: MapPreviewProps) {
  return <MapPreviewDynamic {...props} />;
}

export type { MapMarkerPin, GeoJsonPolygonData, MapPreviewProps } from './map-preview-client';
