import { useState } from 'react';
import { useMutation } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import type { MenuItem, ModifierGroup } from '@/lib/api/types';
import { dishStatus, statusFields, type DishStatus } from '@/lib/dishRules';
import { ownGroups } from '@/lib/addOns';
import { backAt, snoozeUntil, type SnoozeChoice } from '@/lib/snooze';
import { toast } from '../../kit';
import { checkDish, checkStock } from './forms';
import type { StockDraft } from './DishStockFields';

/** Sold out until switched on ('off'), for a while, or keeping the snooze it already has. */
export type SnoozePick = 'off' | 'keep' | SnoozeChoice;

/**
 * The status fields to save. Sold out for a while stays `available` with a time: the server
 * treats it as sold out until then, and it comes back by itself.
 */
function availability(
  status: DishStatus,
  snooze: SnoozePick,
  current: string | null,
  timeZone: string,
) {
  if (status !== 'sold_out' || snooze === 'off')
    return { ...statusFields(status), snoozedUntil: null };
  const snoozedUntil = snooze === 'keep' ? current : snoozeUntil(snooze, Date.now(), timeZone);
  return { available: true, hidden: false, snoozedUntil };
}

/** Everything the dish page edits, its checks, and the save. A null item is a new dish. */
export function useDishForm({
  item,
  initialPhoto,
  venueId,
  defaultSectionId,
  library,
  timeZone,
  onSaved,
}: {
  item: MenuItem | null;
  /** Pre-uploaded food photo when entering from camera snap or gallery pick. */
  initialPhoto?: { mediaId: string; url: string; suggestedName?: string } | null;
  venueId: string;
  defaultSectionId: string;
  /** The menu's add-on library: groups a dish can share. */
  library: ModifierGroup[];
  /** The venue's clock, for snooze times. */
  timeZone: string;
  onSaved: () => void;
}) {
  const { t } = useTranslation();
  const [name, setName] = useState(item?.name.en ?? initialPhoto?.suggestedName ?? '');
  const [description, setDescription] = useState(item?.description?.en ?? '');
  const [price, setPrice] = useState(item ? (item.pricePesewas / 100).toFixed(2) : '');
  const [sectionId, setSectionId] = useState(item?.categoryId ?? defaultSectionId);
  // A snoozed dish is sold out for now, so it opens on Sold out with its time kept.
  const [back] = useState(() => (item ? backAt(item, Date.now(), timeZone) : null));
  const [status, setStatus] = useState<DishStatus>(
    back ? 'sold_out' : item ? dishStatus(item) : 'available',
  );
  const [snooze, setSnooze] = useState<SnoozePick>(back ? 'keep' : 'off');
  const [stockDraft, setStockDraft] = useState<StockDraft>({
    salePrice: item?.salePricePesewas != null ? (item.salePricePesewas / 100).toFixed(2) : '',
    stock: item?.stockCount != null ? String(item.stockCount) : '',
    minQuantity: item?.minQuantity != null ? String(item.minQuantity) : '',
    maxQuantity: item?.maxQuantity != null ? String(item.maxQuantity) : '',
  });
  const [calories, setCalories] = useState(item?.calories ? String(item.calories) : '');
  const [dietary, setDietary] = useState<MenuItem['dietary']>(item?.dietary ?? []);
  const [badges, setBadges] = useState<MenuItem['badges']>(item?.badges ?? []);
  const [dietaryCustom, setDietaryCustom] = useState<string[]>(item?.dietaryCustom ?? []);
  const [allergens, setAllergens] = useState<string[]>(item?.allergens ?? []);
  // A read dish lists its library groups too; only its own are edited here.
  const [groups, setGroups] = useState<ModifierGroup[]>(
    ownGroups(item?.modifierGroups ?? [], library),
  );
  const [groupIds, setGroupIds] = useState<string[]>(item?.modifierGroupIds ?? []);
  // undefined keeps the current photo; null removes it; a string is a new upload.
  const [photoMediaId, setPhotoMediaId] = useState<string | null | undefined>(
    item ? undefined : (initialPhoto?.mediaId ?? undefined),
  );
  const [photoUrl, setPhotoUrl] = useState<string | null>(
    item?.photo?.url ?? initialPhoto?.url ?? null,
  );
  // Opt-in AI photo cleanup: always OFF by default so photos upload raw until the owner asks for AI.
  const [cleanWithAi, setCleanWithAi] = useState(false);
  const [showErrors, setShowErrors] = useState(false);

  const dish = checkDish({ name, price, categoryId: sectionId, groups });
  const stock = checkStock({ pricePesewas: dish.ok ? dish.pricePesewas : 0, ...stockDraft });
  // The first problem wins, top of the form first, so the owner fixes one thing at a time.
  const failed = !dish.ok ? dish.field : !stock.ok ? stock.field : null;
  const error = (field: string) =>
    showErrors && failed === field ? t(`ownerMenu.err.${field}`) : undefined;

  const save = useMutation({
    mutationFn: async () => {
      if (!dish.ok || !stock.ok) throw new Error('invalid');
      const body = {
        name: { ...item?.name, en: dish.name },
        description: { ...item?.description, en: description.trim() },
        pricePesewas: dish.pricePesewas,
        categoryId: sectionId,
        ...availability(status, snooze, item?.snoozedUntil ?? null, timeZone),
        salePricePesewas: stock.salePricePesewas,
        stockCount: stock.stockCount,
        minQuantity: stock.minQuantity,
        maxQuantity: stock.maxQuantity,
        dietary,
        badges,
        dietaryCustom,
        allergens,
        calories: calories.trim() ? Number.parseInt(calories, 10) || undefined : undefined,
        modifierGroups: groups,
        modifierGroupIds: groupIds,
        ...(photoMediaId === undefined ? {} : { photoMediaId }),
      };
      const saved = item
        ? await api.ownerUpdateItem(venueId, item.id, body)
        : await api.ownerCreateItem(venueId, body);
      let aiCleaned = false;
      let aiFailed = false;
      if (cleanWithAi && saved.photo) {
        try {
          const job = await api.ownerCreatePhotoStudioJob(venueId, {
            action: 'retouch',
            itemIds: [saved.id],
            allowSampleOnChannels: false,
          });
          aiCleaned =
            job.status === 'done' || job.status === 'processing' || job.status === 'queued';
          aiFailed = job.status === 'failed';
        } catch {
          aiFailed = true;
        }
      }
      return { saved, aiCleaned, aiFailed };
    },
    onSuccess: ({ aiCleaned, aiFailed }) => {
      if (aiFailed) toast.error(t('ownerMenu.cleanPhotoFailed'));
      else if (aiCleaned) toast.success(t('ownerMenu.cleanPhotoSaved'));
      else toast.success(t('ownerKit.saved'));
      onSaved();
    },
    onError: () => toast.error(t('ownerKit.saveFailed')),
  });

  const togglePopular = (on: boolean) =>
    setBadges((now) => (on ? [...now, 'popular'] : now.filter((b) => b !== 'popular')));

  return {
    fields: {
      name,
      description,
      price,
      sectionId,
      status,
      snooze,
      back,
      stockDraft,
      calories,
      dietary,
      badges,
      dietaryCustom,
      allergens,
      groups,
      groupIds,
      photoUrl,
      cleanWithAi,
    },
    set: {
      name: setName,
      description: setDescription,
      price: setPrice,
      sectionId: setSectionId,
      status: setStatus,
      snooze: setSnooze,
      stockDraft: setStockDraft,
      calories: setCalories,
      dietary: setDietary,
      dietaryCustom: setDietaryCustom,
      allergens: setAllergens,
      groups: setGroups,
      groupIds: setGroupIds,
      togglePopular,
      cleanWithAi: setCleanWithAi,
      photo: (mediaId: string | null, url: string | null) => {
        setPhotoMediaId(mediaId);
        setPhotoUrl(url);
        if (!url) setCleanWithAi(false);
      },
    },
    error,
    saving: save.isPending,
    submit: () => (failed === null ? save.mutate() : setShowErrors(true)),
  };
}
