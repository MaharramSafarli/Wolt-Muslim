import { collection, query } from 'firebase/firestore';
import { Empty, Loading, Screen, db, useAuth, useQueryDocs } from '@halalgo/shared';
import { useStores } from '@/components/data';
import { StoreCard } from '@/components/StoreCard';

export default function Favorites() {
  const uid = useAuth((s) => s.user?.id);
  const { data: favs, loading } = useQueryDocs<object>(uid ? query(collection(db, `users/${uid}/favorites`)) : null, `favs-${uid}`);
  const { stores } = useStores();
  const ids = new Set(favs.map((f) => f.id));
  const list = stores.filter((s) => ids.has(s.id));
  return (
    <Screen back title="Sevimlilər">
      {loading ? <Loading /> : !list.length ? <Empty icon="heart-outline" title="Sevimli məkan yoxdur" text="Məkan səhifəsində ♡ düyməsinə toxunun." /> : list.map((s) => <StoreCard key={s.id} store={s} />)}
    </Screen>
  );
}
