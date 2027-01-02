import { useState } from 'react';
import { useRouter } from 'expo-router';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import type { BusinessCategory } from '@/lib/api/types';
import { useOwnerSession } from '@/features/session';
import { DeskWait } from '../../chrome/OwnerPage';
import { ownerKeys } from '../../data/keys';
import { toast } from '../../kit';
import { planTables } from '../tables/planTables';
import type { WifiForm } from '../services/WifiSection';
import { MenuStep } from './MenuStep';
import { PaymentsStep } from './PaymentsStep';
import { SetupDialog } from './SetupDialog';
import { SetupField } from './SetupField';
import { SetupFrame } from './SetupFrame';
import { SetupHub } from './SetupHub';
import { SetupWelcome } from './SetupWelcome';
import { TablesStep } from './TablesStep';
import { WifiStep } from './WifiStep';
import { BACKDROPS } from './backdrops';
import { KindPicker } from './KindPicker';
import { checklist, dialogFooter, partsOf, showWelcome, type Step } from './setupFlow';
import { kindOf, withKind } from './venueKinds';
import { SUGGESTED_SECTIONS, menuPlan, type SetupDish } from './setupMenu';
import { MenuImportSheet } from '../menu/import/MenuImportSheet';

/**
 * Setup (Clarke, 30 Nov 2026, as Chowdeck's onboarding): a welcome for a new venue, then a "Get
 * started" checklist. Each step opens on its own over the checklist, one short question at a
 * time, and saves when it closes. The menu, Wi-Fi and online payments can be skipped: guests can
 * always pay in person.
 */
export function SetupScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const client = useQueryClient();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const on = Boolean(venueId);
  const venue = useQuery({
    queryKey: ownerKeys.venue(venueId),
    queryFn: () => api.ownerGetVenue(venueId),
    enabled: on,
  });
  // The same menu cache the Menu page reads, keyed by the venue's slug.
  const slug = venue.data?.slug ?? '';
  const menu = useQuery({
    queryKey: ownerKeys.menu(slug),
    queryFn: () => api.getMenu(slug),
    enabled: Boolean(slug),
  });
  const tables = useQuery({
    queryKey: ownerKeys.tables(venueId),
    queryFn: () => api.ownerListTables(venueId),
    enabled: on,
  });
  // The business's categories: the first one is the kind of place, which picks the backdrop.
  const business = useQuery({
    queryKey: ownerKeys.business(),
    queryFn: () => api.ownerGetBusiness(),
    enabled: on,
  });
  // Connecting Paystack in Integrations updates this cache, so coming back shows it connected.
  const payment = useQuery({
    queryKey: ownerKeys.paymentSettings(venueId),
    queryFn: () => api.ownerGetPaymentSettings(venueId),
    enabled: on,
  });
  const [started, setStarted] = useState(false);
  // The step open over the checklist, and which of its parts is showing.
  const [open, setOpen] = useState<{ step: Step; part: number } | null>(null);
  const [importing, setImporting] = useState(false);
  const [showErrors, setShowErrors] = useState(false);
  const [name, setName] = useState<string | null>(null);
  const [place, setPlace] = useState<string | null>(null);
  // The kind picked in the venue step, before it is saved.
  const [kindDraft, setKind] = useState<BusinessCategory | null>(null);
  const [from, setFrom] = useState('1');
  const [to, setTo] = useState('10');
  const [wifiDraft, setWifi] = useState<WifiForm | null>(null);
  // Menu step: ticked sections (null until touched: start from Mains and Drinks) and new dishes.
  const [pickedDraft, setPicked] = useState<string[] | null>(null);
  const [newDishes, setNewDishes] = useState<SetupDish[]>([]);

  const v = venue.data;
  const venueName = name ?? v?.name ?? '';
  const venuePlace = place ?? v?.location.label ?? '';
  const businessKinds = business.data?.business.categories;
  const kind = kindDraft ?? kindOf(businessKinds);
  // Start from the Wi-Fi the venue already has, so a second run doesn't show it empty.
  const wifi: WifiForm = wifiDraft ?? {
    ssid: v?.wifi?.ssid ?? '',
    password: v?.wifi?.password ?? '',
    security: v?.wifi?.security ?? 'WPA2',
    hidden: v?.wifi?.hidden ?? false,
  };
  const existing = tables.data?.items ?? [];
  const plan = planTables(
    'range',
    { start: from, end: to, prefix: '', list: '' },
    existing.map((x) => x.code),
  );
  const paystack = Boolean(payment.data?.paystack);
  const categories = menu.data?.categories ?? [];
  const ownSections = categories.map((c) => c.name.en ?? '').filter(Boolean);
  const picked = pickedDraft ?? (ownSections.length ? [] : ['Mains', 'Drinks']);
  const chips = [...new Set([...ownSections, ...SUGGESTED_SECTIONS, ...picked])];
  const progress = checklist({
    venueName: v?.name ?? '',
    tableCount: existing.length,
    dishCount: menu.data?.items.length ?? 0,
    wifiName: v?.wifi?.ssid ?? '',
    paystack,
  });
  const current = open?.step;

  const problem = (): string | null => {
    if (current === 'venue') return venueName.trim() ? null : t('ownerSetup.err.name');
    if (current === 'tables' && plan.error && existing.length === 0)
      return t(plan.error, { max: 200 });
    return null;
  };

  const save = useMutation({
    mutationFn: async () => {
      if (current === 'venue') {
        await api.ownerUpdateVenue(venueId, {
          name: venueName.trim(),
          location: { label: venuePlace.trim() },
        });
        if (kind !== kindOf(businessKinds))
          await api.ownerUpdateBusiness({ categories: withKind(businessKinds, kind) });
      }
      if (current === 'tables' && plan.codes.length)
        await api.ownerCreateTables(venueId, { codes: plan.codes });
      if (current === 'menu') {
        const made = menuPlan(categories, picked, newDishes);
        const ids = new Map(categories.map((c) => [(c.name.en ?? '').toLowerCase(), c.id]));
        for (const section of made.sections) {
          const created = await api.ownerCreateCategory(venueId, {
            name: { en: section.name },
            kind: section.kind,
            position: section.position,
          });
          ids.set(section.name.toLowerCase(), created.id);
        }
        for (const dish of made.dishes) {
          await api.ownerCreateItem(venueId, {
            categoryId: ids.get(dish.section.toLowerCase()),
            name: { en: dish.name },
            pricePesewas: dish.pricePesewas as never,
            available: true,
          });
        }
        setNewDishes([]);
      }
      if (current === 'wifi' && wifi.ssid.trim())
        await api.ownerUpdateVenue(venueId, { wifi: { ...wifi, ssid: wifi.ssid.trim() } });
    },
    onSuccess: () => {
      setShowErrors(false);
      void client.invalidateQueries({ queryKey: ownerKeys.venue(venueId) });
      void client.invalidateQueries({ queryKey: ownerKeys.business() });
      void client.invalidateQueries({ queryKey: ownerKeys.tables(venueId) });
      void client.invalidateQueries({ queryKey: ownerKeys.menu(slug) });
      setOpen(null);
    },
    onError: () => toast.error(t('ownerKit.saveFailed')),
  });

  const close = () => {
    setShowErrors(false);
    setOpen(null);
  };
  const primary = (kind: string) => {
    if (!open) return;
    if (kind === 'connect') {
      setOpen(null);
      router.push('/owner/integrations');
      return;
    }
    if (kind === 'done') return close();
    if (kind === 'continue') return setOpen({ ...open, part: open.part + 1 });
    const issue = problem();
    if (issue) {
      setShowErrors(true);
      toast.error(issue);
      return;
    }
    save.mutate();
  };
  const err = showErrors ? problem() : null;
  const part = open ? partsOf(open.step)[open.part] : null;
  const footer = open ? dialogFooter(open.step, open.part, paystack) : null;
  const question = part
    ? t(`ownerSetup.title.${part === 'sections' || part === 'dishes' ? part : open?.step}`)
    : '';

  return (
    <SetupFrame
      backdrop={BACKDROPS[kind]}
      steps={progress.items.map((item) => ({
        label: t(`ownerSetup.steps.${item.step}`),
        done: item.done,
      }))}
    >
      <DeskWait
        loading={
          venue.isPending ||
          menu.isPending ||
          tables.isPending ||
          business.isPending ||
          payment.isPending
        }
        error={
          venue.isError || menu.isError || tables.isError || business.isError || payment.isError
        }
        onRetry={() => {
          void venue.refetch();
          void menu.refetch();
          void tables.refetch();
          void business.refetch();
          void payment.refetch();
        }}
      >
        {showWelcome(progress.done, started) ? (
          <SetupWelcome onStart={() => setStarted(true)} />
        ) : (
          <SetupHub
            venueName={v?.name ?? ''}
            items={progress.items}
            done={progress.done}
            onOpen={(step) => setOpen({ step, part: 0 })}
          />
        )}
      </DeskWait>
      {open && footer && part ? (
        <SetupDialog
          step={t(`ownerSetup.steps.${open.step}`)}
          part={open.part}
          parts={partsOf(open.step).length}
          question={question}
          footer={footer}
          busy={save.isPending}
          onBack={() => setOpen({ ...open, part: open.part - 1 })}
          onSkip={close}
          onPrimary={() => primary(footer.primary)}
          onClose={close}
        >
          {part === 'venue' ? (
            <>
              <SetupField
                label={t('ownerSetup.venueName')}
                value={venueName}
                onChangeText={setName}
                error={err ?? undefined}
              />
              <KindPicker value={kind} onChange={setKind} />
              <SetupField
                label={t('ownerSetup.place')}
                value={venuePlace}
                onChangeText={setPlace}
                placeholder={t('ownerSetup.placeHint')}
              />
            </>
          ) : null}
          {part === 'tables' ? (
            <TablesStep
              from={from}
              to={to}
              onFrom={setFrom}
              onTo={setTo}
              plan={plan}
              existing={existing.length}
              error={err}
            />
          ) : null}
          {part === 'sections' || part === 'dishes' ? (
            <MenuStep
              part={part}
              chips={chips}
              existing={ownSections}
              picked={picked}
              onPicked={setPicked}
              dishes={newDishes}
              onDishes={setNewDishes}
              currency={v?.currency ?? 'GHS'}
              onImport={() => {
                setOpen(null);
                setImporting(true);
              }}
            />
          ) : null}
          {part === 'wifi' ? (
            <WifiStep value={wifi} onChange={(k, val) => setWifi({ ...wifi, [k]: val })} />
          ) : null}
          {part === 'payments' ? <PaymentsStep paystack={paystack} /> : null}
        </SetupDialog>
      ) : null}
      <MenuImportSheet
        visible={importing}
        venueId={venueId}
        slug={slug}
        currency={v?.currency ?? 'GHS'}
        onClose={() => setImporting(false)}
      />
    </SetupFrame>
  );
}
