import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import * as Crypto from 'expo-crypto';
import { useLocalSearchParams } from 'expo-router';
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
import {
  CardGrid,
  CategoryRail,
  EmptyCard,
  FilterButton,
  ModalSheet,
  SearchBox,
  cardStyle,
} from '../../kit';
import { categoryIcon } from '../../pos/categoryIcon';
import { previewCounterPromo } from '../../pos/counterPromo';
import { activeFilterCount, filterDishes, NO_FILTER } from '../../pos/dishFilter';
import { pickFeaturedDish } from '../../pos/pinPad';
import { addDish, lineCount, sectionCounts, setQuantity } from '../../pos/register';
import { ChargeSheet, type Paid } from './ChargeSheet';
import { DishFilterSheet } from './DishFilterSheet';
import { DishTile } from './DishTile';
import { OpenOrdersButton } from './OpenOrdersButton';
import { PosWelcomeModal } from './PosWelcomeModal';
import { ReceiptSheet } from './ReceiptSheet';
import { ShiftReportSheet } from './ShiftReportSheet';
import { TicketPanel } from './TicketPanel';
import { usePosData } from './usePosData';
import { useSendToKitchen } from './useSendToKitchen';
import type { DraftLine } from '../../desk/manualOrder';

/**
 * The register (POS): search, Filter, Open orders, Shift report, and cashier lock in the header,
 * category rail above a stable photo-first dish grid, and an always-anchored TicketPanel on wide
 * screens so dish tiles never shift position mid-order. Phones pin the Review order bar in the
 * footer so cashiers never scroll past the full menu to charge.
 */
export function PosScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { wide, desktop, gutter } = useOwnerLayout();
  const params = useLocalSearchParams<{ table?: string }>();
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
  // Null is takeaway; a code (or ?table= from Floor) sends the order to that table.
  const [tableCode, setTableCode] = useState<string | null>(params.table ?? null);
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

  const mobileFooter =
    !wide && count > 0 ? (
      <View
        style={[
          styles.mobileFooter,
          {
            backgroundColor: theme.surface,
            borderTopColor: theme.line,
            paddingHorizontal: gutter,
          },
        ]}
      >
        <Button
          label={`${t('ownerPos.review', { count })} · ${
            check.ok ? formatMoney(pesewas(promoPreview.totalPesewas), data.currency) : ''
          }`}
          onPress={() => setOrderOpen(true)}
        />
      </View>
    ) : undefined;

  return (
    <OwnerPage
      title={t('owner.pos')}
      width="wide"
      footer={mobileFooter}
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
            <Text variant="caption" style={{ fontFamily: theme.fonts.strong }}>
              {t('ownerShiftReport.button')}
            </Text>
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
            <Text variant="caption" style={{ fontFamily: theme.fonts.strong }}>
              {cashierName}
            </Text>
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
                // Stable column count with the TicketPanel anchored so tiles never jump on tap 1.
                <CardGrid columns={desktop ? 4 : 3}>{tiles}</CardGrid>
              )}
            </View>
            <View style={[cardStyle(theme), styles.aside]}>{ticket}</View>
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
  split: { flexDirection: 'row', alignItems: 'flex-start', gap: tokens.space[5] },
  dishes: { flex: 1, minWidth: 0, gap: tokens.space[5] },
  aside: { width: 356, minHeight: 460, maxHeight: 720, overflow: 'hidden' },
  list: { overflow: 'hidden' },
  sheet: { minHeight: 480 },
  mobileFooter: {
    paddingVertical: tokens.space[3],
    borderTopWidth: 1,
  },
  lockBtn: {
    minHeight: 40,
    paddingHorizontal: tokens.space[3],
    borderRadius: tokens.owner.controls.radius,
    borderWidth: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
  },
});
