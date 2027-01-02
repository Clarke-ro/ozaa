import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import type { StaffRole } from '@/features/orders';
import type { FloorTable, Order } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { SkeletonBlock } from '../../chrome/DeskWait';
import { ModalSheet } from '../../kit';
import { TableDetailBody, useTableTitle } from './TableDetailBody';
import type { FloorActions } from './useFloorActions';

/** One table in a sheet over the floor, with bill summary, live actions, and POS/Order links. */
export function TableDetail({
  billLoading = false,
  onClose,
  ...props
}: {
  table: FloorTable;
  bill: Order | null;
  billLoading?: boolean;
  currency: string;
  role: StaffRole;
  actions: FloorActions;
  onMarkPaid: (order: Order) => void;
  onAddItems?: () => void;
  onOpenOrder?: (orderId: string) => void;
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const { title, subtitle } = useTableTitle(props.table);
  return (
    <ModalSheet visible onClose={onClose} title={title} subtitle={subtitle}>
      {billLoading ? (
        <View
          style={styles.loading}
          accessibilityRole="progressbar"
          accessibilityLabel={t('errors.loading')}
        >
          <SkeletonBlock height={72} />
          <SkeletonBlock height={56} />
        </View>
      ) : (
        <TableDetailBody {...props} />
      )}
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  loading: { gap: tokens.space[3] },
});
