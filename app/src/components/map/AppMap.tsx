import { useEffect, useMemo, useRef, useState, type ComponentType, type Ref } from 'react';
import { View } from 'react-native';
import { WebView, type WebViewMessageEvent, type WebViewProps } from 'react-native-webview';

// The library's generic class typing collapses to `never` under current TS; use its props directly.
type WebViewHandle = WebView<object>;
const WV = WebView as unknown as ComponentType<WebViewProps & { ref?: Ref<WebViewHandle> }>;
import { leafletHtml } from './leafletHtml';
import type { AppMapProps } from './types';

/** iOS / Android: Leaflet + OpenStreetMap inside a WebView. */
export function AppMap({ markers, route, fit = true, center, zoom, onPick, height = 260, interactive = true }: AppMapProps) {
  const ref = useRef<WebViewHandle>(null);
  const [ready, setReady] = useState(false);
  const html = useMemo(() => leafletHtml(interactive), [interactive]);
  const payload = JSON.stringify({ __map: 1, markers, route, fit, center, zoom, pickable: !!onPick });

  useEffect(() => {
    if (ready) ref.current?.injectJavaScript(`window.__update(${payload});true;`);
  }, [payload, ready]);

  const onMessage = (e: WebViewMessageEvent) => {
    try {
      const msg = JSON.parse(e.nativeEvent.data);
      if (msg.type === 'ready') setReady(true);
      if (msg.type === 'pick') onPick?.({ lat: msg.lat, lng: msg.lng });
    } catch {}
  };

  return (
    <View style={{ height, overflow: 'hidden' }}>
      <WV ref={ref} originWhitelist={['*']} source={{ html }} onMessage={onMessage} scrollEnabled={false} javaScriptEnabled />
    </View>
  );
}
