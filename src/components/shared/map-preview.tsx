'use client';

import dynamic from 'next/dynamic';
import { Skeleton } from '@/components/ui/skeleton-only';
import type { MapPreviewProps } from './map-preview-client';

const MapPreviewDynamic = dynamic(() => import('./map-preview-client'), {
  ssr: false,
  loading: () => <Skeleton className="h-72 w-full rounded-md" />,
});

export function MapPreview(props: MapPreviewProps) {
  return <MapPreviewDynamic {...props} />;
}

export type { MapMarkerPin, GeoJsonPolygonData, MapPreviewProps } from './map-preview-client';
