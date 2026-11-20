import { useQuery } from '@tanstack/react-query';
import { useBuyerLocation } from '@/components/BuyerBits';
import { Screen } from '@/components/Screen';
import { StoreCard } from '@/components/StoreCard';
import { Empty, Loading } from '@/components/ui';
import { api } from '@/lib/api';
import type { StoreCard as Store } from '@/lib/types';

export default function Favorites() {
  const { coords } = useBuyerLocation();
  const { data, isLoading } = useQuery({
    queryKey: ['favorites', coords.lat, coords.lng],
    queryFn: () => api.get<Store[]>(`/favorites?lat=${coords.lat}&lng=${coords.lng}`),
  });
  return (
    <Screen back title="Sevimlilər">
      {isLoading ? <Loading /> : !data?.length ? <Empty icon="heart-outline" title="Sevimli məkan yoxdur" text="Məkan səhifəsində ♡ düyməsinə toxunun." /> : data.map((s) => <StoreCard key={s.id} store={s} />)}
    </Screen>
  );
}
