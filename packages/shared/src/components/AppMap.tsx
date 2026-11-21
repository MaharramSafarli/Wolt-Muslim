import { useEffect, useMemo, useRef } from 'react';
import { Text, View } from 'react-native';
import MapView, { Marker, PROVIDER_GOOGLE, Polyline, type LatLng as MapLatLng } from 'react-native-maps';
import { decodePolyline } from '../geo';
import { colors } from '../theme';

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
  /** Encoded Google polyline (road route from the Routes API). Drawn instead of straight lines when given. */
  polyline?: string | null;
  fit?: boolean;
  center?: { lat: number; lng: number };
  zoom?: number;
  onPick?: (p: { lat: number; lng: number }) => void;
  height?: number;
  showsUserLocation?: boolean;
}

const EMOJI: Record<MarkerKind, string> = { store: '🏪', home: '🏠', courier: '🛵', pin: '📍' };

function Pin({ kind }: { kind: MarkerKind }) {
  const size = kind === 'courier' ? 44 : 36;
  const bg = kind === 'store' ? colors.text : kind === 'courier' ? '#fff' : colors.primary;
  return (
    <View
      style={{
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: bg,
        borderWidth: 3,
        borderColor: kind === 'courier' ? colors.primary : '#fff',
        alignItems: 'center',
        justifyContent: 'center',
        elevation: 4,
      }}
    >
      <Text style={{ fontSize: kind === 'courier' ? 22 : 17 }}>{EMOJI[kind]}</Text>
    </View>
  );
}

const zoomToDelta = (z: number) => 360 / 2 ** z;

/** Google Map used by every screen (stores, tracking, address picking). */
export function AppMap({ markers, route, polyline, fit = true, center, zoom = 15, onPick, height = 260, showsUserLocation }: AppMapProps) {
  const ref = useRef<MapView>(null);
  const key = markers.map((m) => m.id).sort().join(',');
  const coords = markers.map((m) => ({ latitude: m.lat, longitude: m.lng }));
  const first = center ?? markers[0] ?? { lat: 40.4093, lng: 49.8671 };

  // Fit the camera when the set of markers changes (not on every courier move).
  useEffect(() => {
    if (!fit || center || coords.length < 2) return;
    const t = setTimeout(() => ref.current?.fitToCoordinates(coords, { edgePadding: { top: 60, right: 60, bottom: 60, left: 60 }, animated: true }), 300);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, fit]);

  useEffect(() => {
    if (center) ref.current?.animateCamera({ center: { latitude: center.lat, longitude: center.lng }, zoom }, { duration: 300 });
  }, [center?.lat, center?.lng, zoom]); // eslint-disable-line react-hooks/exhaustive-deps

  const roadLine = useMemo(() => (polyline ? decodePolyline(polyline) : null), [polyline]);
  const straight: MapLatLng[] = (route ?? [])
    .map((id) => markers.find((m) => m.id === id))
    .filter((m): m is MapMarker => !!m)
    .map((m) => ({ latitude: m.lat, longitude: m.lng }));

  return (
    <View style={{ height, overflow: 'hidden' }}>
      <MapView
        ref={ref}
        provider={PROVIDER_GOOGLE}
        style={{ flex: 1 }}
        initialRegion={{ latitude: first.lat, longitude: first.lng, latitudeDelta: zoomToDelta(zoom), longitudeDelta: zoomToDelta(zoom) }}
        onPress={onPick ? (e) => onPick({ lat: e.nativeEvent.coordinate.latitude, lng: e.nativeEvent.coordinate.longitude }) : undefined}
        showsUserLocation={showsUserLocation}
        toolbarEnabled={false}
        showsMyLocationButton={false}
      >
        {roadLine && <Polyline coordinates={roadLine} strokeColor={colors.primary} strokeWidth={5} />}
        {straight.length > 1 && <Polyline coordinates={straight} strokeColor={colors.primary} strokeWidth={3} lineDashPattern={[12, 10]} />}
        {markers.map((m) => (
          <Marker key={m.id} coordinate={{ latitude: m.lat, longitude: m.lng }} title={m.label} anchor={{ x: 0.5, y: 0.5 }} tracksViewChanges={false}>
            <Pin kind={m.kind} />
          </Marker>
        ))}
      </MapView>
    </View>
  );
}
