import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import type { TablePatch } from '@/lib/api/types';
import { ownerKeys } from '../../data/keys';
import { toast } from '../../kit';

/** Saves a table's name, area and seats, then refreshes the tables and the Floor. */
export function useEditTable(venueId: string, onDone: () => void) {
  const { t } = useTranslation();
  const client = useQueryClient();
  return useMutation({
    mutationFn: ({ tableId, patch }: { tableId: string; patch: TablePatch }) =>
      api.ownerUpdateTable(venueId, tableId, patch),
    onSuccess: () => {
      onDone();
      toast.success(t('ownerTables.edit.saved'));
      void client.invalidateQueries({ queryKey: ownerKeys.tables(venueId) });
      void client.invalidateQueries({ queryKey: ownerKeys.floor(venueId) });
    },
    onError: () => toast.error(t('ownerKit.saveFailed')),
  });
}
