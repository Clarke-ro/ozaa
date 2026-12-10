import type { StaffRole } from '@/features/orders';
import type { FloorTable, Order } from '@/lib/api/types';
import { ModalSheet } from '../../kit';
import { TableDetailBody, useTableTitle } from './TableDetailBody';
import type { FloorActions } from './useFloorActions';

/** One table in a sheet over the floor, with bill summary, live actions, and POS/Order links. */
export function TableDetail({
  onClose,
  ...props
}: {
  table: FloorTable;
  bill: Order | null;
  currency: string;
  role: StaffRole;
  actions: FloorActions;
  onMarkPaid: (order: Order) => void;
  onAddItems?: () => void;
  onOpenOrder?: (orderId: string) => void;
  onClose: () => void;
}) {
  const { title, subtitle } = useTableTitle(props.table);
  return (
    <ModalSheet visible onClose={onClose} title={title} subtitle={subtitle}>
      <TableDetailBody {...props} />
    </ModalSheet>
  );
}
