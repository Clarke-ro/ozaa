import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useQuery } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import { useOwnerSession } from '@/features/session';
import { tokens } from '@/theme/tokens';
import { DeskWait, OwnerPage } from '../../chrome/OwnerPage';
import { ownerKeys } from '../../data/keys';
import { useDraft } from '../../data/useDraft';
import { useSaveVenue } from '../../data/useSaveVenue';
import { Button } from '@/ui/Button';
import { checkNotice, draftOf, type NoticeDraft } from '../../desk/noticeForm';
import { useOwnerLayout } from '../../chrome/layout';
import { NoticePreview } from './NoticePreview';
import { NoticeCard, type NoticeKind } from './NoticeCard';

// Every venue has opening hours with a zone; this is only a safety net while it loads.
const FALLBACK_ZONE = 'Africa/Accra';

type Drafts = Record<NoticeKind, NoticeDraft>;

/** Store notice: a scrolling banner and a popup on the guest pages, side by side on desktop. */
export function NoticeScreen() {
  const { desktop } = useOwnerLayout();
  const { t } = useTranslation();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const venue = useQuery({
    queryKey: ownerKeys.venue(venueId),
    queryFn: () => api.ownerGetVenue(venueId),
    enabled: Boolean(venueId),
  });
  const slug = venue.data?.slug ?? '';
  const menu = useQuery({
    queryKey: ownerKeys.menu(slug),
    queryFn: () => api.getMenu(slug),
    enabled: Boolean(slug),
  });
  const zone = venue.data?.hours.timezone ?? FALLBACK_ZONE;
  const saved = venue.data?.noticeSettings;
  const draft = useDraft<Drafts>({
    banner: draftOf(saved?.banner, zone),
    popup: draftOf(saved?.popup, zone),
  });
  const [showErrors, setShowErrors] = useState(false);

  const save = useSaveVenue(venueId, () => {
    setShowErrors(false);
    draft.reset();
  });
  const current = draft.value;
  const checks = {
    banner: checkNotice(current.banner, zone),
    popup: checkNotice(current.popup, zone),
  };
  const errorFor = (kind: NoticeKind) => (field: 'title' | 'text' | 'starts' | 'ends') => {
    const check = checks[kind];
    return showErrors && !check.ok && check.field === field
      ? t(`ownerNotice.err.${field}`)
      : undefined;
  };

  const submit = () => {
    if (!checks.banner.ok || !checks.popup.ok) {
      setShowErrors(true);
      return;
    }
    save.mutate({ noticeSettings: { banner: checks.banner.notice, popup: checks.popup.notice } });
  };

  return (
    <OwnerPage width="mid" title={t('owner.notice')}>
      <DeskWait
        loading={venue.isPending}
        error={venue.isError}
        onRetry={() => void venue.refetch()}
      >
        <View style={[styles.split, desktop && styles.row]}>
          <View style={[styles.stack, desktop && styles.form]}>
            {(['banner', 'popup'] as const).map((kind) => (
              <View key={kind}>
                <NoticeCard
                  kind={kind}
                  draft={current[kind]}
                  onDraft={(next) => draft.set(kind, next)}
                  timeZone={zone}
                  error={errorFor(kind)}
                  inlinePreview={!desktop}
                />
              </View>
            ))}
            <View style={styles.actions}>
              <Button
                label={t('ownerNotice.save')}
                loading={save.isPending}
                onPress={submit}
                style={styles.short}
              />
              {draft.dirty ? (
                <Button
                  label={t('ownerKit.discard')}
                  tone="ghost"
                  onPress={() => {
                    draft.reset();
                    setShowErrors(false);
                  }}
                  style={styles.short}
                />
              ) : null}
            </View>
          </View>
          {desktop && venue.data ? (
            <View style={styles.aside}>
              <NoticePreview
                venue={venue.data}
                categories={menu.data?.categories}
                dishes={menu.data?.items}
                banner={current.banner}
                popup={current.popup}
              />
            </View>
          ) : null}
        </View>
      </DeskWait>
    </OwnerPage>
  );
}

const styles = StyleSheet.create({
  // Canvas: the two notices on the left, the phone preview (360 px) on the right, 24 px apart.
  split: { gap: tokens.space[6] },
  row: { flexDirection: 'row', alignItems: 'flex-start' },
  form: { flex: 1, minWidth: 0 },
  aside: { width: 360 },
  stack: { gap: tokens.space[8] },
  actions: { flexDirection: 'row', gap: 10 },
  short: { minHeight: 40 },
});
