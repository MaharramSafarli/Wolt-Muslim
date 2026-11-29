import { useEffect, useMemo, useRef, useState, type ComponentType, type Ref } from 'react';
import { View } from 'react-native';
import { WebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';
import { decodePolyline } from '../geo';
import { leafletHtml } from './map/leafletHtml';

// The library's generic class typing collapses to `never` under current TS; use its props directly.
type WebViewHandle = WebView<object>;
const WV = WebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebViewHandle> }>;

export type MarkerKind = 'store' | 'home' | 'courier' | 'pin';

export interface MapMarker {
  id: string;
  lat: number;
  lng: number;
  kind: MarkerKind;
  label?: string;
}

export interface AppMapProps {
  markers: MapMarker[];
  /** Dashed straight lines between these marker ids, in order. */
  route?: string[];
  /** Encoded polyline of the road route (from OSRM at checkout). */
  polyline?: string | null;
  fit?: boolean;
  center?: { lat: number; lng: number };
  zoom?: number;
  onPick?: (p: { lat: number; lng: number }) => void;
  height?: number;
  showsUserLocation?: boolean; // kept for API compatibility
}

/** OpenStreetMap (Leaflet) map used on every screen — free, no API key. */
export function AppMap({ markers, route, polyline, fit = true, center, zoom, onPick, height = 260 }: AppMapProps) {
  const ref = useRef<WebViewHandle>(null);
  const [ready, setReady] = useState(false);
  const html = useMemo(() => leafletHtml(), []);
  const line = useMemo(() => (polyline ? decodePolyline(polyline).map((p) => [p.latitude, p.longitude]) : null), [polyline]);
  const payload = JSON.stringify({ markers, route, line, fit, center, zoom, pickable: !!onPick });

  useEffect(() => {
    if (ready) ref.current?.injectJavaScript(`window.__update(${payload});true;`);
  }, [payload, ready]);

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const m = JSON.parse(e.nativeEvent.data);
      if (m.type === 'ready') setReady(true);
      if (m.type === 'pick') onPick?.({ lat: m.lat, lng: m.lng });
    } catch {}
  };

  return (
    <View style={{ height, overflow: 'hidden', backgroundColor: '#eef2f5' }}>
      <WV ref={ref} originWhitelist={['*']} source={{ html, baseUrl: 'https://localhost/' }} onMessage={onMessage} scrollEnabled={false} javaScriptEnabled nestedScrollEnabled />
    </View>
  );
}
