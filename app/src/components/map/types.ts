export type MarkerKind = 'store' | 'home' | 'courier' | 'me' | 'pin';

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  kind: MarkerKind;
  label?: string;
}

export interface AppMapProps {
  markers: MapMarker[];
  /** Draw dashed lines between these marker ids, in order (e.g. ['courier', 'home']). */
  route?: string[];
  /** Fit the view to all markers whenever their set changes (default true). */
  fit?: boolean;
  center?: { lat: number; lng: number };
  zoom?: number;
  /** Tap the map to choose a point (address picker). */
  onPick?: (p: { lat: number; lng: number }) => void;
  height?: number | `${number}%`;
  interactive?: boolean;
}
