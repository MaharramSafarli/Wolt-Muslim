import { useEffect, useMemo, useRef, useState } from 'react';
import { View } from 'react-native';
import { leafletHtml } from './leafletHtml';
import type { AppMapProps } from './types';

/** Web: the same Leaflet page inside an iframe. */
export function AppMap({ markers, route, fit = true, center, zoom, onPick, height = 260, interactive = true }: AppMapProps) {
  const ref = useRef<HTMLIFrameElement>(null);
  const [ready, setReady] = useState(false);
  const html = useMemo(() => leafletHtml(interactive), [interactive]);
  const payload = JSON.stringify({ __map: 1, markers, route, fit, center, zoom, pickable: !!onPick });
  const pickRef = useRef(onPick);
  pickRef.current = onPick;

  useEffect(() => {
    const handler = (e: MessageEvent) => {
      if (e.source !== ref.current?.contentWindow) return;
      try {
        const msg = typeof e.data === 'string' ? JSON.parse(e.data) : e.data;
        if (msg.type === 'ready') setReady(true);
        if (msg.type === 'pick') pickRef.current?.({ lat: msg.lat, lng: msg.lng });
      } catch {}
    };
    window.addEventListener('message', handler);
    return () => window.removeEventListener('message', handler);
  }, []);

  useEffect(() => {
    if (ready) ref.current?.contentWindow?.postMessage(payload, '*');
  }, [payload, ready]);

  return (
    <View style={{ height, overflow: 'hidden' }}>
      <iframe ref={ref} srcDoc={html} style={{ border: 0, width: '100%', height: '100%' }} title="map" />
    </View>
  );
}
