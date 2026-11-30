import { useLocalSearchParams, useRouter } from 'expo-router';
import { PayScreen } from '@/features/pay';
import { SidePanel } from '@/ui/SidePanel';

export default function Route() {
  const { venue } = useLocalSearchParams<{ venue: string }>();
  const router = useRouter();
  const slug = venue ?? '';
  // Desktop: a panel over the menu; closing it goes back to the menu underneath.
  const close = () => (router.canGoBack() ? router.back() : router.replace(`/${slug}`));
  return (
    <SidePanel onClose={close}>
      <PayScreen slug={slug} />
    </SidePanel>
  );
}
