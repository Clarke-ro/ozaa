import { useEffect, useState } from 'react';
import { useRouter } from 'expo-router';
import { api } from '@/lib/api';
import { toMessageKey } from '@/lib/api/errors';
import { useGuestSession } from '@/features/session';
// Mock only: the contract does not return the open order on the session yet, so the mock keeps
// it on the side. In http mode this always answers null.
import { peekOpenOrder } from '@/mocks/openOrder';
import { ErrorState, LoadingState } from '@/ui/states';
import { HomeScreen } from './HomeScreen';

const TABLE_CODE = /^[A-Za-z0-9-]{1,12}$/;

/**
 * Where a table's QR code lands (/slug/t/12?k=key), and the table guest's home from then on: open
 * a guest session for that table with the code's key, then show the venue's home with its
 * services right here. The address stays /slug/t/12, so it never mixes with the online-ordering
 * link (/slug). A bad code goes back to the start; a failed request can be retried, and an old or
 * copied QR code (wrong key) says to scan the code on the table again.
 */
export function TableEntryScreen({
  slug,
  table,
  tableKey,
}: {
  slug: string;
  table: string | undefined;
  tableKey: string | null;
}) {
  const router = useRouter();
  const tableCode = typeof table === 'string' && TABLE_CODE.test(table) ? table : null;
  const saveGuest = useGuestSession((state) => state.saveGuest);
  // On phones the saved visit is read back a moment after start. Saving the table before that
  // finished let the old visit (no table) overwrite it, and orders then said "table only".
  const hydrated = useGuestSession((state) => state.hydrated);
  // Already at this table (back from the menu, or a reload): no new session needed. In-app links
  // home carry no key, so no key in the address means "this visit"; a different key means the
  // owner made a new QR code, which starts a new visit.
  const here = useGuestSession(
    (state) =>
      state.slug === slug &&
      state.tableCode === tableCode &&
      (tableKey === null || state.tableKey === tableKey) &&
      Boolean(state.token),
  );
  // The message key of the last failure, or null.
  const [failed, setFailed] = useState<string | null>(null);
  // Bumped by Try again to run the request once more.
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!tableCode || here || !hydrated) return;
    let live = true;
    api
      .createGuestSession({ venueSlug: slug, tableCode, tableKey: tableKey ?? undefined })
      .then((session) => {
        if (!live) return;
        saveGuest({
          token: session.guestToken,
          slug,
          tableCode: session.table?.code ?? tableCode,
          tableKey,
          orderId: peekOpenOrder(session.guestToken),
        });
      })
      .catch((error: unknown) => {
        if (!live) return;
        const key = toMessageKey(error);
        setFailed(key === 'errors.tableKeyInvalid' ? key : 'errors.generic');
      });
    return () => {
      live = false;
    };
  }, [slug, saveGuest, tableCode, tableKey, here, hydrated, attempt]);

  if (!tableCode) return <ErrorState onRetry={() => router.replace(`/${slug}`)} />;
  if (failed) {
    return (
      <ErrorState
        messageKey={failed}
        onRetry={() => {
          setFailed(null);
          setAttempt((n) => n + 1);
        }}
      />
    );
  }
  return here ? <HomeScreen slug={slug} /> : <LoadingState />;
}
