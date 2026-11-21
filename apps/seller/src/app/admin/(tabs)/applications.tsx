import { router } from 'expo-router';
import { collection, doc, orderBy, query, serverTimestamp, updateDoc, where } from 'firebase/firestore';
import { useState } from 'react';
import { Linking, Text } from 'react-native';
import { Badge, Button, Card, Chip, Empty, Loading, Row, Screen, dateTime, db, font, space, useQueryDocs, type PartnerApplication } from '@halalgo/shared';

const LABEL = { NEW: 'Yeni', CONTACTED: 'Əlaqə saxlanılıb', APPROVED: 'Təsdiqlənib', REJECTED: 'Rədd edilib' } as const;
const TONE = { NEW: 'warning', CONTACTED: 'info', APPROVED: 'success', REJECTED: 'danger' } as const;
type Status = keyof typeof LABEL;

export default function Applications() {
  const [filter, setFilter] = useState<Status | ''>('');
  const q = filter
    ? query(collection(db, 'partnerApplications'), where('status', '==', filter), orderBy('createdAt', 'desc'))
    : query(collection(db, 'partnerApplications'), orderBy('createdAt', 'desc'));
  const { data, loading } = useQueryDocs<PartnerApplication>(q, `apps-${filter}`);
  const setStatus = (id: string, status: Status) => updateDoc(doc(db, 'partnerApplications', id), { status, updatedAt: serverTimestamp() });

  return (
    <Screen title="Tərəfdaş müraciətləri">
      <Row gap={space.sm} style={{ flexWrap: 'wrap', marginBottom: space.lg }}>
        <Chip label="Hamısı" active={!filter} onPress={() => setFilter('')} />
        {(Object.keys(LABEL) as Status[]).map((k) => (
          <Chip key={k} label={LABEL[k]} active={filter === k} onPress={() => setFilter(k)} />
        ))}
      </Row>
      {loading ? (
        <Loading />
      ) : !data.length ? (
        <Empty icon="mail-open-outline" title="Müraciət yoxdur" />
      ) : (
        data.map((a) => (
          <Card key={a.id} style={{ marginBottom: space.md }}>
            <Row style={{ justifyContent: 'space-between' }}>
              <Text style={[font.h3, { flex: 1 }]}>{a.businessName}</Text>
              <Badge label={LABEL[a.status]} tone={TONE[a.status]} />
            </Row>
            <Text style={[font.small, { marginTop: 4 }]}>
              {a.category} · {dateTime(a.createdAt)}
            </Text>
            <Text style={[font.body, { marginTop: space.sm }]}>
              👤 {a.contactName} · {a.phone}
            </Text>
            {a.email ? <Text style={font.body}>✉️ {a.email}</Text> : null}
            <Text style={font.body}>📍 {a.address}</Text>
            {a.message ? <Text style={[font.small, { marginTop: 6 }]}>“{a.message}”</Text> : null}
            <Row gap={space.sm} style={{ marginTop: space.md, flexWrap: 'wrap' }}>
              <Button title="Zəng" icon="call" size="sm" variant="secondary" onPress={() => Linking.openURL(`tel:${a.phone}`)} />
              <Button title="WhatsApp" icon="logo-whatsapp" size="sm" variant="secondary" onPress={() => Linking.openURL(`https://wa.me/${a.phone.replace('+', '')}`)} />
              {a.status === 'NEW' && <Button title="Əlaqə saxlanıldı" size="sm" variant="secondary" onPress={() => setStatus(a.id, 'CONTACTED')} />}
              {(a.status === 'NEW' || a.status === 'CONTACTED') && (
                <>
                  <Button title="Hesab aç" icon="checkmark" size="sm" onPress={() => router.push({ pathname: '/admin/approve/[id]', params: { id: a.id } })} />
                  <Button title="Rədd et" size="sm" variant="danger" onPress={() => setStatus(a.id, 'REJECTED')} />
                </>
              )}
            </Row>
          </Card>
        ))
      )}
    </Screen>
  );
}
