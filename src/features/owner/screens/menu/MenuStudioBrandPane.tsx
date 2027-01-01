import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import type { VenueSettings } from '@/lib/api/types';
import { orderSections, type HomeSection } from '@/features/venue';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { ownerKeys } from '../../data/keys';
import { useDraft } from '../../data/useDraft';
import { toast } from '../../kit';
import { BrandPhotos } from '../branding/BrandPhotos';
import { HomeOrderSection } from '../branding/HomeOrderSection';
import { WordsSection } from '../branding/WordsSection';

export type BrandPreviewPatch = {
  name: string;
  tagline?: string;
  description: VenueSettings['description'];
  sectionOrder: HomeSection[];
  banner: VenueSettings['banner'];
  logo: VenueSettings['logo'];
};

/**
 * Brand settings directly inside Menu Studio (cover photo, logo, venue words, and Table home
 * button order) so owners never leave Menu to hunt inside Settings for branding or live preview.
 */
export function MenuStudioBrandPane({
  venue,
  onPreviewChange,
}: {
  venue: VenueSettings;
  onPreviewChange: (patch: BrandPreviewPatch | null) => void;
}) {
  const { t } = useTranslation();
  const client = useQueryClient();
  const serverOrder = useMemo(
    () => orderSections(venue.sectionOrder) as string[],
    [venue.sectionOrder],
  );
  const draft = useDraft({
    name: venue.name,
    tagline: venue.tagline ?? '',
    description: venue.description?.en ?? '',
    order: serverOrder,
  });
  const [banner, setBanner] = useState<{ id: string; url: string | null } | undefined>(undefined);
  const [logo, setLogo] = useState<{ id: string | null; url: string | null } | undefined>(
    undefined,
  );
  const f = draft.value;
  const dirty = draft.dirty || banner !== undefined || logo !== undefined;
  const orderKey = f.order.join(',');

  useEffect(() => {
    if (!dirty) {
      onPreviewChange(null);
      return;
    }
    onPreviewChange({
      name: f.name || venue.name,
      tagline: f.tagline || undefined,
      description: { ...venue.description, en: f.description },
      sectionOrder: orderKey.split(',') as HomeSection[],
      banner: banner?.url ? { ...venue.banner, url: banner.url } : venue.banner,
      logo: logo ? (logo.url ? { url: logo.url, width: 1, height: 1 } : null) : venue.logo,
    });
  }, [dirty, f.name, f.tagline, f.description, orderKey, banner, logo, venue, onPreviewChange]);

  useEffect(() => () => onPreviewChange(null), [onPreviewChange]);

  const reset = () => {
    draft.reset();
    setBanner(undefined);
    setLogo(undefined);
  };

  const save = useMutation({
    mutationFn: () =>
      api.ownerUpdateVenue(venue.id, {
        name: f.name.trim(),
        tagline: f.tagline.trim() || undefined,
        description: { ...venue.description, en: f.description.trim() },
        sectionOrder: f.order as HomeSection[],
        ...(banner ? { bannerMediaId: banner.id } : {}),
        ...(logo ? { logoMediaId: logo.id } : {}),
      }),
    onSuccess: () => {
      toast.success(t('ownerBranding.saved'));
      reset();
      void client.invalidateQueries({ queryKey: ownerKeys.venue(venue.id) });
    },
    onError: () => toast.error(t('ownerKit.saveFailed')),
  });

  const submit = () => {
    if (!dirty) return;
    if (!f.name.trim()) return toast.error(t('ownerBranding.nameMissing'));
    save.mutate();
  };

  return (
    <ScrollView
      style={styles.scroll}
      contentContainerStyle={styles.stack}
      nestedScrollEnabled
      showsVerticalScrollIndicator={false}
    >
      <BrandPhotos
        venueId={venue.id}
        coverUrl={banner?.url ?? venue.banner?.url ?? null}
        logoUrl={logo ? logo.url : (venue.logo?.url ?? null)}
        onCover={setBanner}
        onLogo={setLogo}
      />
      <WordsSection value={f} onChange={(key, text) => draft.set(key, text)} />
      <HomeOrderSection order={f.order} onOrder={(order) => draft.set('order', order)} />
      <View style={styles.actions}>
        <Button
          label={t('ownerBranding.saveBranding')}
          size="md"
          loading={save.isPending}
          disabled={!dirty}
          onPress={submit}
        />
        {dirty ? (
          <Button label={t('ownerKit.discard')} tone="ghost" size="md" onPress={reset} />
        ) : null}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  scroll: { flex: 1, maxHeight: 640 },
  stack: { gap: tokens.space[4], paddingBottom: tokens.space[4] },
  actions: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
});
