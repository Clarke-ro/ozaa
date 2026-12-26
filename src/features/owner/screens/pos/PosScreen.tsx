import { useState } from 'react';
import { ScrollView, StyleSheet, View, useWindowDimensions } from 'react-native';
import * as Crypto from 'expo-crypto';
import { useLocalSearchParams } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Store } from 'lucide-react-native';
import { useOwnerSession } from '@/features/session';
import type { Order } from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { isOnGuestMenu, isSoldOut } from '@/lib/dishRules';
import { formatMoney } from '@/lib/money';
import { deliveryQuote, onlineOrderingOf } from '@/lib/onlineOrdering';
import { useNow } from '@/lib/useNow';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { useTheme } from '@/ui/theme';
import { useOwnerLayout } from '../../chrome/layout';
import { DeskWait, OwnerPage } from '../../chrome/OwnerPage';
import { manualOrder, type DraftLine } from '../../desk/manualOrder';
import { CardGrid, EmptyCard, ModalSheet, cardStyle, toast } from '../../kit';
import { previewCounterPromo } from '../../pos/counterPromo';
import { activeFilterCount, filterDishes, NO_FILTER } from '../../pos/dishFilter';
import { EMPTY_DELIVERY, type DeliveryDraft, type OrderKind } from '../../pos/orderWhere';
import { pickFeaturedDish } from '../../pos/pinPad';
import {
  addDish,
  lineCount,
  POS_GRID_GAP,
  POS_PHONE_COLUMNS,
  POS_SPLIT_FROM,
  posGridColumns,
  sectionCounts,
} from '../../pos/register';
import { computeSaleTotals } from '../../pos/saleTotals';
import { ChargeSheet, type Paid } from './ChargeSheet';
import { DishFilterSheet } from './DishFilterSheet';
import { DishTile } from './DishTile';
import { PosCategoryBar } from './PosCategoryBar';
import { PosHeaderTools } from './PosHeaderTools';
import { PosWelcomeModal } from './PosWelcomeModal';
import { ReceiptSheet } from './ReceiptSheet';
import { ShiftReportSheet } from './ShiftReportSheet';
import { TicketPanel } from './TicketPanel';
import { usePosData } from './usePosData';
import { useSendToKitchen } from './useSendToKitchen';

/**
 * The Owner Register (POS):
 * - Split screens (>= 1000 px): fixed header above two side-by-side white cards:
 *   LEFT: always-visible Current Sale; RIGHT: Menu (category bar + full-top-image dish grid).
 * - Narrow tablets & phones (< 1000 px): clean Menu card + pinned bottom bar opening Current Sale.
 * - Order destination (table/takeaway/pickup/delivery) & payment open AFTER clicking Pay.
 */
export function PosScreen() {
  const theme = useTheme();
  const { t } = useTranslation();
  const { wide, desktop, gutter } = useOwnerLayout();
  const { width } = useWindowDimensions();
  const splitPane = width >= POS_SPLIT_FROM;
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
  const [gridWidth, setGridWidth] = useState(0);
  const [lines, setLines] = useState<DraftLine[]>([]);
  const [note, setNote] = useState('');
  // Pre-selected only when deep-linked from Floor (?table=); configured after clicking Pay.
  const [lastTableParam, setLastTableParam] = useState(params.table);
  const [orderKind, setOrderKind] = useState<OrderKind>(params.table ? 'table' : null);
  const [tableCode, setTableCode] = useState<string | null>(params.table ?? null);
  const [delivery, setDelivery] = useState<DeliveryDraft>(EMPTY_DELIVERY);
  const [promoCode, setPromoCode] = useState<string | null>(null);
  const [missing, setMissing] = useState<{ key: string; group: string } | null>(null);
  const [orderOpen, setOrderOpen] = useState(false);
  const [charging, setCharging] = useState(false);
  const [paid, setPaid] = useState<Paid | null>(null);
  // One id per counter order; savedOrder & momoAttempt stay lifted so close/reopen retries stay safe.
  const [clientOrderId, setClientOrderId] = useState(() => Crypto.randomUUID());
  const [savedOrder, setSavedOrder] = useState<Order | null>(null);
  const [momoAttempt, setMomoAttempt] = useState(0);

  // Sync Floor deep-link (?table=3) when navigating back to an already-mounted Register.
  if (params.table !== lastTableParam) {
    setLastTableParam(params.table);
    if (params.table && lines.length === 0 && !savedOrder) {
      setOrderKind('table');
      setTableCode(params.table);
    }
  }

  const menu = data.menu.data;
  const sections = (menu?.categories ?? []).filter((c) => !c.hidden);
  const needle = query.trim().toLowerCase();
  const onMenu = (menu?.items ?? []).filter(isOnGuestMenu);
  const counts = sectionCounts(onMenu);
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

  const check = manualOrder(lines);
  const checkoutChannel = orderKind === 'pickup' || orderKind === 'delivery' ? 'online' : 'table';
  const tablePromoPreview = previewCounterPromo(data.promos, lines, promoCode, now, data.timeZone, 'table');
  const onlinePromoPreview = previewCounterPromo(data.promos, lines, promoCode, now, data.timeZone, 'online');
  // Before destination is picked, allow an online-only promo code to stay valid until Checkout.
  const salePromoPreview =
    orderKind === null && tablePromoPreview.invalidCode && !onlinePromoPreview.invalidCode
      ? { ...tablePromoPreview, invalidCode: false }
      : checkoutChannel === 'online'
        ? onlinePromoPreview
        : tablePromoPreview;
  const checkoutPromoPreview = checkoutChannel === 'online' ? onlinePromoPreview : tablePromoPreview;
  const effectivePromo = checkoutPromoPreview.invalidCode ? null : promoCode;

  const taxSetup = data.venue.data?.tax ?? null;
  const ordering = onlineOrderingOf(data.venue.data?.onlineOrdering);
  // Server priceOrder() evaluates freeOverPesewas against pre-promo subtotal.
  const deliveryFeeQuote = deliveryQuote(
    { ...ordering, enabled: true, delivery: { ...ordering.delivery, enabled: true } },
    0,
    checkoutPromoPreview.subtotalPesewas,
  );
  const deliveryFeePesewas = deliveryFeeQuote.ok ? deliveryFeeQuote.feePesewas : 0;

  // Current Sale totals never include delivery fee until Delivery is chosen inside Checkout.
  const saleTotals = computeSaleTotals({
    subtotalPesewas: pesewas(salePromoPreview.subtotalPesewas),
    discountPesewas: pesewas(salePromoPreview.discountPesewas),
    tax: taxSetup,
  });
  const checkoutTotals = computeSaleTotals({
    subtotalPesewas: pesewas(checkoutPromoPreview.subtotalPesewas),
    discountPesewas: pesewas(checkoutPromoPreview.discountPesewas),
    deliveryFeePesewas: pesewas(orderKind === 'delivery' ? deliveryFeePesewas : 0),
    tax: taxSetup,
  });

  const count = lineCount(lines);
  const hasTicket = count > 0;
  const orderLocked = savedOrder !== null;
  const countOf = (id: string) => lines.find((l) => l.key === id)?.quantity ?? 0;

  const updateLines = (next: DraftLine[]) => {
    if (orderLocked) return;
    setLines(next);
    if (missing) setMissing(null);
  };

  const add = (id: string) => {
    if (orderLocked) return;
    const item = menu?.items.find((d) => d.id === id);
    if (item) updateLines(addDish(lines, item));
  };

  const nextOrder = () => {
    setPaid(null);
    setCharging(false);
    setSavedOrder(null);
    setMomoAttempt(0);
    setLines([]);
    setNote('');
    setOrderKind(null);
    setTableCode(null);
    setDelivery(EMPTY_DELIVERY);
    setPromoCode(null);
    setMissing(null);
    setOrderOpen(false);
    setClientOrderId(Crypto.randomUUID());
  };

  const openCheckout = () => {
    if (!check.ok) {
      if (check.reason === 'choice') {
        setMissing({ key: check.key, group: check.group });
        toast.error(t('ownerOrders.create.errChoice', { group: check.group }));
        if (!splitPane) setOrderOpen(true);
      }
      return;
    }
    setMissing(null);
    setOrderOpen(false);
    setCharging(true);
  };

  const sender = useSendToKitchen(venueId, nextOrder);

  const categoryItems = [
    { id: 'all', label: t('ownerPos.all'), count: counts.all ?? 0 },
    ...sections.map((s) => ({ id: s.id, label: s.name.en, count: counts[s.id] ?? 0 })),
  ];

  const tiles = dishes.map((item) => (
    <DishTile
      key={item.id}
      item={item}
      currency={data.currency}
      count={countOf(item.id)}
      soldOut={!item.available || isSoldOut(item, now)}
      disabled={orderLocked}
      onAdd={() => add(item.id)}
    />
  ));

  const ticket = (
    <TicketPanel
      key={clientOrderId}
      titled={splitPane}
      compact={!desktop}
      locked={orderLocked}
      lines={lines}
      totals={saleTotals}
      pricesIncludeTax={Boolean(taxSetup?.pricesIncludeTax)}
      promoCode={promoCode}
      promoPreview={salePromoPreview}
      missing={missing}
      note={note}
      currency={data.currency}
      onLines={updateLines}
      onNote={(text) => {
        if (!orderLocked) setNote(text);
      }}
      onPromoCode={(code) => {
        if (!orderLocked) setPromoCode(code);
      }}
      onClear={nextOrder}
      onPay={openCheckout}
    />
  );

  const menuGrid =
    dishes.length === 0 ? (
      <EmptyCard
        icon={Store}
        title={t('ownerPos.noDishes')}
        description={t('ownerPos.noDishesBody')}
      />
    ) : (
      <CardGrid
        columns={wide ? posGridColumns(gridWidth) : POS_PHONE_COLUMNS}
        gap={wide ? POS_GRID_GAP : tokens.space[3]}
      >
        {tiles}
      </CardGrid>
    );

  const menuContent = (
    <View
      style={styles.menuInner}
      testID="pos-menu-panel"
      onLayout={
        !splitPane && wide
          ? (e) => {
              const w = Math.round(e.nativeEvent.layout.width);
              if (w !== gridWidth) setGridWidth(w);
            }
          : undefined
      }
    >
      <PosCategoryBar
        items={categoryItems}
        value={section}
        filterCount={activeFilterCount(filter)}
        onChange={setSection}
        onOpenFilter={() => setFiltering(true)}
      />
      {splitPane ? (
        <ScrollView
          style={styles.menuScroll}
          contentContainerStyle={styles.menuGridContent}
          showsVerticalScrollIndicator
          onLayout={(e) => {
            const w = Math.round(e.nativeEvent.layout.width);
            if (w !== gridWidth) setGridWidth(w);
          }}
        >
          {menuGrid}
        </ScrollView>
      ) : (
        menuGrid
      )}
    </View>
  );

  const mobileFooter =
    !splitPane && hasTicket ? (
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
          label={`${t('ownerPos.review', { count })} · ${formatMoney(saleTotals.totalPesewas, data.currency)}`}
          onPress={() => setOrderOpen(true)}
        />
      </View>
    ) : undefined;

  return (
    <OwnerPage
      title={t('owner.pos')}
      width="wide"
      fixed={splitPane}
      toolsBelow={!desktop}
      footer={mobileFooter}
      tools={
        <PosHeaderTools
          venueId={venueId}
          query={query}
          cashierName={cashierName}
          wide={wide}
          desktop={desktop}
          onQuery={setQuery}
          onOpenShift={() => setShiftOpen(true)}
          onLock={() => setLocked(true)}
        />
      }
    >
      <DeskWait
        loading={data.venue.isPending || data.menu.isPending}
        error={data.venue.isError || data.menu.isError}
        onRetry={() => void data.menu.refetch()}
      >
        {splitPane ? (
          <View style={styles.workspace}>
            <View style={[cardStyle(theme), styles.salePane]}>{ticket}</View>
            <View style={[cardStyle(theme), styles.menuPane]}>{menuContent}</View>
          </View>
        ) : (
          <View style={[cardStyle(theme), wide ? styles.tabletMenuCard : styles.phoneMenuCard]}>
            {menuContent}
          </View>
        )}
      </DeskWait>

      {!splitPane && orderOpen ? (
        <ModalSheet
          visible
          fullScreen
          title={t('ownerPos.currentSale')}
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
          promoCode={effectivePromo}
          count={count}
          totals={checkoutTotals}
          pricesIncludeTax={Boolean(taxSetup?.pricesIncludeTax)}
          orderKind={orderKind}
          tableCode={tableCode}
          delivery={delivery}
          methods={data.methods}
          onlineMomo={data.onlineMomo}
          currency={data.currency}
          sending={sender.isPending}
          savedOrder={savedOrder}
          momoAttempt={momoAttempt}
          onOrderCreated={setSavedOrder}
          onMomoAttempt={setMomoAttempt}
          onOrderKind={setOrderKind}
          onTable={setTableCode}
          onDelivery={setDelivery}
          onSendToKitchen={(where) =>
            sender.mutate({
              clientOrderId,
              lines: check.lines,
              note,
              tableCode: where.tableCode,
              ...(where.fulfilment ? { fulfilment: where.fulfilment } : {}),
              ...(effectivePromo ? { promoCode: effectivePromo } : {}),
            })
          }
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
          onNext={nextOrder}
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
  workspace: { flex: 1, minHeight: 0, flexDirection: 'row', gap: tokens.space[4] },
  salePane: {
    width: '40%',
    minWidth: 340,
    maxWidth: 440,
    height: '100%',
    overflow: 'hidden',
  },
  menuPane: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    padding: tokens.space[4],
    overflow: 'hidden',
  },
  tabletMenuCard: { padding: tokens.space[4] },
  phoneMenuCard: { padding: tokens.space[3] },
  menuInner: { flex: 1, minHeight: 0, gap: tokens.space[4] },
  menuScroll: { flex: 1, minHeight: 0 },
  menuGridContent: { paddingBottom: tokens.space[4] },
  sheet: { minHeight: 460 },
  mobileFooter: { paddingVertical: tokens.space[3], borderTopWidth: 1 },
});
