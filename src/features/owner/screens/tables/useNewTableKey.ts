import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import type { Table } from '@/lib/api/types';
import { ownerKeys } from '../../data/keys';
import { toast } from '../../kit';

/**
 * Gives a table a new QR code. The old printed code stops working and guests who joined with it
 * are asked to scan again, so the toast says to print the table's card again.
 */
export function useNewTableKey(venueId: string, onDone: () => void) {
  const { t } = useTranslation();
  const client = useQueryClient();
  return useMutation({
    mutationFn: (table: Table) => api.ownerRotateTableKey(venueId, table.id),
    onSuccess: (table) => {
      onDone();
      toast.success(
        t('ownerTables.newQr.done', {
          name: table.label ?? t('ownerOrders.table', { code: table.code }),
        }),
      );
      void client.invalidateQueries({ queryKey: ownerKeys.tables(venueId) });
      void client.invalidateQueries({ queryKey: ownerKeys.floor(venueId) });
    },
    onError: () => toast.error(t('ownerKit.saveFailed')),
  });
}
