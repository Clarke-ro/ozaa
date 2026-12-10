import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import * as Crypto from 'expo-crypto';
import { useTranslation } from 'react-i18next';
import { ClipboardList, Lock, Store } from 'lucide-react-native';
import { useOwnerSession } from '@/features/session';
import { useNow } from '@/lib/useNow';
import { pesewas } from '@/lib/brand';
import { isOnGuestMenu, isSoldOut } from '@/lib/dishRules';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';
import { DeskWait, OwnerPage } from '../../chrome/OwnerPage';
import { manualOrder } from '../../desk/manualOrder';
import { CardGrid, EmptyCard, ModalSheet, SearchBox, cardStyle } from '../../kit';
import { categoryIcon } from '../../pos/categoryIcon';
import { previewCounterPromo } from '../../pos/counterPromo';
import { activeFilterCount, filterDishes, NO_FILTER } from '../../pos/dishFilter';
import { pickFeaturedDish } from '../../pos/pinPad';
import { addDish, lineCount, sectionCounts, setQuantity } from '../../pos/register';
import { CategoryRail } from './CategoryRail';
import { ChargeSheet, type Paid } from './ChargeSheet';
import { DishFilterSheet } from './DishFilterSheet';
import { DishTile } from './DishTile';
import { FilterButton } from './FilterButton';
import { OpenOrdersButton } from './OpenOrdersButton';
import { PosWelcomeModal } from './PosWelcomeModal';
import { ReceiptSheet } from './ReceiptSheet';
import { ShiftReportSheet } from './ShiftReportSheet';
import { TicketPanel } from './TicketPanel';
import { usePosData } from './usePosData';
import { useSendToKitchen } from './useSendToKitchen';
import type { DraftLine } from '../../desk/manualOrder';

/**
 * The register (POS, Phase 7; Register v2 from Clarke's POS inspiration, 8–9 Dec 2026): search,
 * Filter and an Open orders button in the header, category icons first, photo tiles to tap
 * dishes into a counter order for takeaway or a table, then Send to kitchen (pay later) or Charge (cash with change and a
 * pad, card machine, transfer or MoMo to the venue's number) and a receipt. Wide screens show
 * the dishes and the order side by side; phones a list and a bar that opens the order. It uses
 * the staff order and mark-paid calls Orders already has.
 */
export function PosScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { wide, desktop } = useOwnerLayout();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const cashierName = useOwnerSession((state) => state.firstName) ?? t('ownerPos.cashier');
  const data = usePosData(venueId);
  const [locked, setLocked] = useState(false);
  const [shiftOpen, setShiftOpen] = useState(false);
  const [section, setSection] = useState('all');
  const [query, setQuery] = useState('');
  const [filter, setFilter] = useState(NO_FILTER);
  const [filtering, setFiltering] = useState(false);
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [note, setNote] = useState('');
  // Null is takeaway; a code sends the order to that table.
  const [tableCode, setTableCode] = useState<string | null>(null);
  const [promoCode, setPromoCode] = useState<string | null>(null);
  const [missing, setMissing] = useState<{ key: string; group: string } | null>(null);
  const [orderOpen, setOrderOpen] = useState(false);
  const [charging, setCharging] = useState(false);
  const [paid, setPaid] = useState<Paid | null>(null);
  // One id per counter order: retries of the same charge never make a second order.
  const [clientOrderId, setClientOrderId] = useState(() => Crypto.randomUUID());

  const menu = data.menu.data;
  const sections = (menu?.categories ?? []).filter((c) => !c.hidden);
  const needle = query.trim().toLowerCase();
  const onMenu = (menu?.items ?? []).filter(isOnGuestMenu);
  const counts = sectionCounts(onMenu);
  // A dish snoozed until 17:00 comes back on its own.
  const now = useNow(60_000);
  const dishes = filterDishes(
    onMenu.filter(
      (item) =>
        (section === 'all' || item.categoryId === section) &&
        (!needle || item.name.en.toLowerCase().includes(needle)),
    ),
    filter,
    now,
  );
  const rail = (
    <CategoryRail
      value={section}
      onChange={setSection}
      items={[
        {
          id: 'all',
          label: t('ownerPos.all'),
          count: counts.all ?? 0,
          icon: 'all',
        },
        ...sections.map((s) => ({
          id: s.id,
          label: s.name.en,
          count: counts[s.id] ?? 0,
          icon: categoryIcon(s.name.en, s.kind),
        })),
      ]}
    />
  );
  const check = manualOrder(lines);
  const promoPreview = previewCounterPromo(data.promos, lines, promoCode, now, data.timeZone);
  const effectivePromo = promoPreview.invalidCode ? null : promoCode;
  const count = lineCount(lines);
  const countOf = (id: string) => lines.find((l) => l.key === id)?.quantity ?? 0;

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
    setTableCode(null);
    setPromoCode(null);
    setMissing(null);
    setClientOrderId(Crypto.randomUUID());
  };
  const sender = useSendToKitchen(venueId, () => {
    setOrderOpen(false);
    next();
  });
  const send = () => {
    if (check.ok) {
      sender.mutate({
        clientOrderId,
        lines: check.lines,
        note,
        tableCode,
        ...(effectivePromo ? { promoCode: effectivePromo } : {}),
      });
    } else if (check.reason === 'choice') {
      setMissing({ key: check.key, group: check.group });
      setOrderOpen(true);
    }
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
      onCount={(n) => setLines(setQuantity(lines, item.id, n))}
    />
  ));
  const ticket = (
    <TicketPanel
      venueId={venueId}
      titled={wide}
      lines={lines}
      check={check}
      promoCode={promoCode}
      promoPreview={promoPreview}
      missing={missing}
      note={note}
      tableCode={tableCode}
      currency={data.currency}
      sending={sender.isPending}
      onLines={setLines}
      onNote={setNote}
      onTable={setTableCode}
      onPromoCode={setPromoCode}
      onSend={send}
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
      // Search and Filter on the header line, with Open orders as a button to the Orders page
      // (Clarke, 9 Dec 2026). Phones put them under the title.
      tools={
        <>
          <SearchBox value={query} onChange={setQuery} label={t('ownerPos.search')} fixed={wide} />
          <FilterButton count={activeFilterCount(filter)} onPress={() => setFiltering(true)} />
          <OpenOrdersButton venueId={venueId} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('ownerShiftReport.button')}
            onPress={() => setShiftOpen(true)}
            style={({ pressed }) => [
              styles.lockBtn,
              {
                borderColor: theme.line,
                backgroundColor: pressed ? theme.wash : theme.surface,
              },
            ]}
          >
            <ClipboardList size={15} color={theme.text} strokeWidth={2} />
            <Text variant="caption">{t('ownerShiftReport.button')}</Text>
          </Pressable>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={t('ownerPos.lockRegister')}
            onPress={() => setLocked(true)}
            style={({ pressed }) => [
              styles.lockBtn,
              {
                borderColor: theme.line,
                backgroundColor: pressed ? theme.wash : theme.surface,
              },
            ]}
          >
            <Lock size={15} color={theme.text} strokeWidth={2} />
            <Text variant="caption">{cashierName}</Text>
          </Pressable>
        </>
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
              {rail}
              {dishes.length === 0 ? (
                <EmptyCard
                  icon={Store}
                  title={t('ownerPos.noDishes')}
                  description={t('ownerPos.noDishesBody')}
                />
              ) : (
                // Without the order panel the dishes take its room: one more tile a row.
                <CardGrid columns={(desktop ? 4 : 3) + (lines.length === 0 ? 1 : 0)}>
                  {tiles}
                </CardGrid>
              )}
            </View>
            {/* The order panel only appears once a dish is in the order (Clarke, 8 Dec 2026). */}
            {lines.length > 0 ? (
              <View style={[cardStyle(theme), styles.aside]}>{ticket}</View>
            ) : null}
          </View>
        ) : (
          <>
            {rail}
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
                  check.ok ? formatMoney(pesewas(promoPreview.totalPesewas), data.currency) : ''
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
          tableCode={tableCode}
          promoCode={effectivePromo}
          count={count}
          estimatePesewas={promoPreview.totalPesewas}
          methods={data.methods}
          onlineMomo={data.onlineMomo}
          currency={data.currency}
          onClose={() => setCharging(false)}
          onPaid={(done) => {
            setCharging(false);
            setPaid(done);
          }}
        />
      ) : null}
      {filtering ? (
        <DishFilterSheet
          value={filter}
          shown={dishes.length}
          onChange={setFilter}
          onClose={() => setFiltering(false)}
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
      {shiftOpen ? (
        <ShiftReportSheet
          venueId={venueId}
          venueName={data.venue.data?.name ?? ''}
          onClose={() => setShiftOpen(false)}
        />
      ) : null}
      <PosWelcomeModal
        visible={locked}
        venueId={venueId}
        venue={data.venue.data}
        featured={pickFeaturedDish(menu?.items ?? [], now)}
        currency={data.currency}
        cashierName={cashierName}
        onOpenRegister={() => setLocked(false)}
      />
    </OwnerPage>
  );
}

const styles = StyleSheet.create({
  split: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[6] },
  dishes: { flex: 1, minWidth: 0, gap: tokens.space[5] },
  // As tall as the order, up to the point where its dishes scroll inside the panel.
  aside: { width: 380, maxHeight: 720, overflow: 'hidden' },
  list: { overflow: 'hidden' },
  sheet: { minHeight: 480 },
  lockBtn: {
    minHeight: 40,
    paddingHorizontal: tokens.space[3],
    borderRadius: tokens.radius.sm,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
});
