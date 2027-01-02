import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { VenuePublic } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { ServiceList } from './ServiceList';
import { orderSections } from './sectionOrder';
import { isServiceFlaggedOff } from './serviceFlags';

/** Services the API knows about but the guest app has no screen for yet. Never shown as a dead end. */
export const NOT_BUILT: readonly string[] = ['reserve', 'events'];

/**
 * The four service sections from brand.md section 6. Every service, Menu included, is the same
 * full-width card; the API's order puts Menu first in "At your table".
 */
export function ServiceGrid({
  services,
  payOnline,
  sectionOrder,
  onOpen,
}: {
  slug: string;
  services: VenuePublic['services'];
  /** The venue's own Paystack is connected. Without it there is no in-app Pay, so no Pay card. */
  payOnline: boolean;
  /** The owner's order for the sections (Branding); missing means the usual order. */
  sectionOrder?: readonly string[] | null;
  onOpen: (id: string) => void;
}) {
  const { t } = useTranslation();
  return (
    <View>
      {orderSections(sectionOrder).map((section) => {
        const items = services.filter(
          (service) =>
            service.enabled &&
            service.section === section &&
            !NOT_BUILT.includes(service.id) &&
            !isServiceFlaggedOff(service.id) &&
            (service.id !== 'pay' || payOnline),
        );
        if (items.length === 0) return null;
        return (
          <View key={section} style={styles.block}>
            <Text variant="title" accessibilityRole="header" style={styles.heading}>
              {t(`home.sections.${section}`)}
            </Text>
            <ServiceList items={items} onOpen={onOpen} />
          </View>
        );
      })}
    </View>
  );
}

const styles = StyleSheet.create({
  block: { marginTop: tokens.space[8] },
  heading: { paddingHorizontal: tokens.grid.mobile.margin, marginBottom: tokens.space[3] },
});
