import * as Location from 'expo-location';
import { router } from 'expo-router';
import { addDoc, collection, serverTimestamp } from 'firebase/firestore';
import { useEffect, useRef, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { AppMap, Button, Chip, DEFAULT_LOCATION, ErrorText, Input, Row, Screen, call, colors, db, font, space, useAuth } from '@halalgo/shared';
import { useDelivery } from '@/store/delivery';

type Suggestion = { placeId: string; text: string; secondary: string };

/** Pick an address: search (Google Places), use GPS, or tap the Google map. */
export default function NewAddress() {
  const uid = useAuth((s) => s.user?.id);
  const setLocation = useDelivery((s) => s.setLocation);
  const [point, setPoint] = useState(DEFAULT_LOCATION);
  const [street, setStreet] = useState('');
  const [details, setDetails] = useState('');
  const [label, setLabel] = useState('Ev');
  const [search, setSearch] = useState('');
  const [suggestions, setSuggestions] = useState<Suggestion[]>([]);
  const [loading, setLoading] = useState(false);
  const [locating, setLocating] = useState(false);
  const [error, setError] = useState<Error | null>(null);
  const skipSearch = useRef(false);

  const pick = async (p: { lat: number; lng: number }) => {
    setPoint(p);
    try {
      const r = await call<{ address: string | null }>('maps', { op: 'reverse', ...p });
      if (r.address) setStreet(r.address);
    } catch {}
  };

  const useMyLocation = async () => {
    setLocating(true);
    setError(null);
    try {
      const { status } = await Location.requestForegroundPermissionsAsync();
      if (status !== 'granted') throw new Error('Məkan icazəsi verilmədi. Ünvanı axtarın və ya xəritədə seçin.');
      const p = await Location.getCurrentPositionAsync({ accuracy: Location.Accuracy.Balanced });
      await pick({ lat: p.coords.latitude, lng: p.coords.longitude });
    } catch (e) {
      setError(e as Error);
    } finally {
      setLocating(false);
    }
  };

  useEffect(() => {
    useMyLocation();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (skipSearch.current) {
      skipSearch.current = false;
      return;
    }
    if (search.trim().length < 3) return setSuggestions([]);
    const t = setTimeout(async () => {
      try {
        const r = await call<{ results: Suggestion[] }>('maps', { op: 'autocomplete', input: search, ...point });
        setSuggestions(r.results);
      } catch {}
    }, 350);
    return () => clearTimeout(t);
  }, [search]); // eslint-disable-line react-hooks/exhaustive-deps

  const choose = async (s: Suggestion) => {
    setSuggestions([]);
    skipSearch.current = true;
    setSearch(s.text);
    const r = await call<{ place: { lat: number; lng: number; address: string } | null }>('maps', { op: 'place', placeId: s.placeId });
    if (r.place) {
      setPoint({ lat: r.place.lat, lng: r.place.lng });
      setStreet(r.place.address || s.text);
    }
  };

  const save = async () => {
    if (!uid) return;
    setLoading(true);
    setError(null);
    try {
      const a = { label, street: street.trim(), details: details.trim() || null, lat: point.lat, lng: point.lng };
      const ref = await addDoc(collection(db, `users/${uid}/addresses`), { ...a, createdAt: serverTimestamp() });
      setLocation({ addressId: ref.id, ...a });
      router.back();
    } catch (e) {
      setError(e as Error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Screen back title="Yeni ünvan" contentStyle={{ padding: 0 }} footer={<Button title="Ünvanı yadda saxla" loading={loading} disabled={street.trim().length < 3} onPress={save} />}>
      <View style={{ paddingHorizontal: space.lg, paddingBottom: space.sm }}>
        <Input placeholder="🔎 Ünvan axtar (küçə, bina, yer)" value={search} onChangeText={setSearch} />
        {suggestions.map((s) => (
          <Pressable key={s.placeId} onPress={() => choose(s)} style={{ paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <Text style={font.body}>{s.text}</Text>
            {s.secondary ? <Text style={font.small}>{s.secondary}</Text> : null}
          </Pressable>
        ))}
      </View>
      <AppMap markers={[{ id: 'pin', lat: point.lat, lng: point.lng, kind: 'pin' }]} fit={false} center={point} zoom={16} onPick={pick} height={260} showsUserLocation />
      <Text style={[font.small, { paddingHorizontal: space.lg, paddingTop: space.sm }]}>Dəqiq yeri seçmək üçün xəritəyə toxunun.</Text>
      <Row gap={space.sm} style={{ padding: space.lg, flexWrap: 'wrap' }}>
        <Button title="Mənim məkanım" icon="locate" variant="secondary" size="sm" loading={locating} onPress={useMyLocation} />
        {['Ev', 'İş', 'Digər'].map((l) => (
          <Chip key={l} label={l} active={label === l} onPress={() => setLabel(l)} />
        ))}
      </Row>
      <View style={{ paddingHorizontal: space.lg }}>
        <Input label="Küçə və ev" value={street} onChangeText={setStreet} placeholder="Nizami küç. 10" />
        <Input label="Mənzil, mərtəbə, giriş" value={details} onChangeText={setDetails} placeholder="Mənzil 5, 2-ci mərtəbə" />
        <ErrorText error={error} />
      </View>
    </Screen>
  );
}
