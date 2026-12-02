import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as Crypto from 'expo-crypto';
import { useTranslation } from 'react-i18next';
import { Store } from 'lucide-react-native';
import { useOwnerSession } from '@/features/session';
import { useNow } from '@/lib/useNow';
import { pesewas } from '@/lib/brand';
import { isOnGuestMenu, isSoldOut } from '@/lib/dishRules';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';
import { DeskWait, OwnerPage } from '../../chrome/OwnerPage';
import { PageTabs } from '../../chrome/PageTabs';
import { manualOrder } from '../../desk/manualOrder';
import { CardGrid, EmptyCard, ModalSheet, SearchBox, cardStyle } from '../../kit';
import { addDish, lineCount } from '../../pos/register';
import { ChargeSheet, type Paid } from './ChargeSheet';
import { DishTile } from './DishTile';
import { ReceiptSheet } from './ReceiptSheet';
import { TicketPanel } from './TicketPanel';
import { usePosData } from './usePosData';
import type { DraftLine } from '../../desk/manualOrder';

/**
 * The register (POS, Phase 7; canvas POS page): tap dishes into a counter order, charge it
 * (cash with change, card machine, transfer or MoMo to the venue's number) and hand over a
 * receipt. Wide screens show the dishes and the order side by side; phones a list and a bar that
 * opens the order. It uses the staff order and mark-paid calls Orders already has.
 */
export function PosScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { wide, desktop } = useOwnerLayout();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const data = usePosData(venueId);
  const [section, setSection] = useState('all');
  const [query, setQuery] = useState('');
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [note, setNote] = useState('');
  const [missing, setMissing] = useState<{ key: string; group: string } | null>(null);
  const [orderOpen, setOrderOpen] = useState(false);
  const [charging, setCharging] = useState(false);
  const [paid, setPaid] = useState<Paid | null>(null);
  // One id per counter order: retries of the same charge never make a second order.
  const [clientOrderId, setClientOrderId] = useState(() => Crypto.randomUUID());

  const menu = data.menu.data;
  const sections = (menu?.categories ?? []).filter((c) => !c.hidden);
  const needle = query.trim().toLowerCase();
  const dishes = (menu?.items ?? []).filter(
    (item) =>
      isOnGuestMenu(item) &&
      (section === 'all' || item.categoryId === section) &&
      (!needle || item.name.en.toLowerCase().includes(needle)),
  );
  const check = manualOrder(lines);
  const count = lineCount(lines);
  const countOf = (id: string) => lines.find((l) => l.key === id)?.quantity ?? 0;
  // A dish snoozed until 17:00 comes back on its own.
  const now = useNow(60_000);

  const add = (id: string) => {
    const item = menu?.items.find((d) => d.id === id);
    if (item) setLines(addDish(lines, item));
  };
  const charge = () => {
    if (check.ok) {
      setMissing(null);
      setCharging(true);
    } else if (check.reason === 'choice') {
      setMissing({ key: check.key, group: check.group });
      setOrderOpen(true);
    }
  };
  const next = () => {
    setPaid(null);
    setLines([]);
    setNote('');
    setMissing(null);
    setClientOrderId(Crypto.randomUUID());
  };

  const tiles = dishes.map((item, i) => (
    <DishTile
      key={item.id}
      item={item}
      currency={data.currency}
      count={countOf(item.id)}
      soldOut={!item.available || isSoldOut(item, now)}
      row={!wide}
      first={i === 0}
      onAdd={() => add(item.id)}
    />
  ));
  const ticket = (
    <TicketPanel
      titled={wide}
      lines={lines}
      check={check}
      missing={missing}
      note={note}
      currency={data.currency}
      onLines={setLines}
      onNote={setNote}
      onCharge={() => {
        setOrderOpen(false);
        charge();
      }}
    />
  );

  return (
    <OwnerPage
      title={t('owner.pos')}
      width="wide"
      tools={<SearchBox value={query} onChange={setQuery} label={t('ownerPos.search')} fixed />}
      tabs={
        sections.length > 0 ? (
          <PageTabs<string>
            label={t('ownerPos.sections')}
            value={section}
            onChange={setSection}
            tabs={[
              { id: 'all', label: t('ownerPos.all') },
              ...sections.map((s) => ({ id: s.id, label: s.name.en })),
            ]}
          />
        ) : undefined
      }
    >
      <DeskWait
        loading={data.venue.isPending || data.menu.isPending}
        error={data.venue.isError || data.menu.isError}
        onRetry={() => void data.menu.refetch()}
      >
        {wide ? (
          <View style={styles.split}>
            <View style={styles.dishes}>
              {dishes.length === 0 ? (
                <EmptyCard
                  icon={Store}
                  title={t('ownerPos.noDishes')}
                  description={t('ownerPos.noDishesBody')}
                />
              ) : (
                <CardGrid columns={desktop ? 4 : 3}>{tiles}</CardGrid>
              )}
            </View>
            <View style={[cardStyle(theme), styles.aside]}>{ticket}</View>
          </View>
        ) : (
          <>
            {dishes.length === 0 ? (
              <EmptyCard
                icon={Store}
                title={t('ownerPos.noDishes')}
                description={t('ownerPos.noDishesBody')}
              />
            ) : (
              <View style={[cardStyle(theme), styles.list]}>{tiles}</View>
            )}
            {count > 0 ? (
              <Button
                label={`${t('ownerPos.review', { count })} · ${
                  check.ok ? formatMoney(pesewas(check.estimatePesewas), data.currency) : ''
                }`}
                onPress={() => setOrderOpen(true)}
              />
            ) : null}
          </>
        )}
      </DeskWait>
      {!wide && orderOpen ? (
        <ModalSheet
          visible
          fullScreen
          title={t('ownerPos.order')}
          onClose={() => setOrderOpen(false)}
        >
          <View style={styles.sheet}>{ticket}</View>
        </ModalSheet>
      ) : null}
      {charging && check.ok ? (
        <ChargeSheet
          venueId={venueId}
          clientOrderId={clientOrderId}
          lines={check.lines}
          note={note}
          count={count}
          estimatePesewas={check.estimatePesewas}
          methods={data.methods}
          currency={data.currency}
          onClose={() => setCharging(false)}
          onPaid={(done) => {
            setCharging(false);
            setPaid(done);
          }}
        />
      ) : null}
      {paid ? (
        <ReceiptSheet
          paid={paid}
          venue={data.venue.data?.name ?? ''}
          tin={data.tin}
          currency={data.currency}
          timeZone={data.timeZone}
          onNext={next}
        />
      ) : null}
    </OwnerPage>
  );
}

const styles = StyleSheet.create({
  split: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[6] },
  dishes: { flex: 1, minWidth: 0 },
  aside: { width: 360, height: 640, overflow: 'hidden' },
  list: { overflow: 'hidden' },
  sheet: { minHeight: 480 },
});
