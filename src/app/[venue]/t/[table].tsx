import { useLocalSearchParams } from 'expo-router';
import { TableEntryScreen } from '@/features/venue';
import { tableKeyFromLink } from '@/lib/tableLink';

export default function TableEntryRoute() {
  const { venue, table, k } = useLocalSearchParams<{ venue: string; table: string; k?: string }>();
  return <TableEntryScreen slug={venue ?? ''} table={table} tableKey={tableKeyFromLink(k)} />;
}
