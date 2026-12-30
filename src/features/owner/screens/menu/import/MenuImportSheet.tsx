import { useEffect, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { api } from '@/lib/api';
import type {
  MenuImportApplyResult,
  MenuImportCreateRequest,
  MenuImportItem,
  MenuImportJob,
} from '@/lib/api/types';
import { pesewas } from '@/lib/brand';
import { buildApplyPayload, canApplyImport } from '@/lib/menuImport/mergeImportItems';
import { formatMoney } from '@/lib/money';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { ownerKeys } from '../../../data/keys';
import { ModalSheet, toast } from '../../../kit';
import type { UploadedDishPhoto } from '../dishPhotoQueue';
import { ImportMethodStep, type ImportPanelMode } from './ImportMethodStep';
import { ImportReadingStep } from './ImportReadingStep';
import { ImportReviewStep } from './ImportReviewStep';

type Stage = 'choose' | 'reading' | 'review';

/**
 * End-to-end Menu Import drawer:
 * 1. Choose from direct food photo routes (camera / gallery into DishDrawer), starter templates, or menu file / text import
 * 2. Ultra-clean Reading progress screen (auto-polls until ready)
 * 3. Review & Smart Merge into the venue's live menu
 */
export function MenuImportSheet({
  visible,
  venueId,
  slug,
  currency,
  initialMode = 'files',
  onClose,
  onDishPhotos,
  onAddSingleDish,
  onImported,
}: {
  visible: boolean;
  venueId: string;
  slug: string;
  currency: string;
  initialMode?: ImportPanelMode;
  onClose: () => void;
  onDishPhotos?: (photos: UploadedDishPhoto[]) => void;
  onAddSingleDish?: () => void;
  onImported?: (result: MenuImportApplyResult) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const client = useQueryClient();

  const [stage, setStage] = useState<Stage>('choose');
  const [lastRequest, setLastRequest] = useState<MenuImportCreateRequest | null>(null);
  const [job, setJob] = useState<MenuImportJob | null>(null);
  const [items, setItems] = useState<MenuImportItem[]>([]);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [submitError, setSubmitError] = useState<string | null>(null);

  const currencySymbol = formatMoney(pesewas(0), currency).replace(/[\d.,\s]/g, '');

  const reset = () => {
    setStage('choose');
    setJob(null);
    setItems([]);
    setAnswers({});
    setSubmitError(null);
  };

  const close = () => {
    reset();
    onClose();
  };

  const start = useMutation({
    mutationFn: (request: MenuImportCreateRequest) => {
      setSubmitError(null);
      return api.ownerCreateMenuImport(venueId, request);
    },
    onSuccess: (created, request) => {
      setSubmitError(null);
      setLastRequest(request);
      setJob(created);
      if (created.status === 'ready') {
        setItems(created.items);
        setStage('review');
      } else {
        setStage('reading');
      }
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : t('ownerKit.saveFailed');
      setSubmitError(msg);
      toast.error(msg);
    },
  });

  // Poll cleanly every 900 ms while reading until the server/mock transitions to ready or failed.
  useEffect(() => {
    if (!visible || stage !== 'reading' || !job) return;
    if (job.status === 'ready' || job.status === 'failed') return;

    let alive = true;
    const timer = setTimeout(() => {
      void api
        .ownerGetMenuImport(venueId, job.id)
        .then((next) => {
          if (!alive) return;
          setJob(next);
          if (next.status === 'ready') {
            setItems(next.items);
            setStage('review');
          }
        })
        .catch(() => {
          if (!alive) return;
          setJob((prev) => (prev ? { ...prev, status: 'failed' } : prev));
        });
    }, 900);

    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [visible, stage, job, venueId]);

  const apply = useMutation({
    mutationFn: () => {
      setSubmitError(null);
      if (!job) throw new Error('No import job');
      const questionAnswers = Object.entries(answers).map(([questionId, optionId]) => ({
        questionId,
        optionId,
      }));
      const payload = buildApplyPayload(items, job.modifierGroups, questionAnswers);
      return api.ownerApplyMenuImport(venueId, job.id, payload);
    },
    onSuccess: async (result) => {
      if (slug) await client.invalidateQueries({ queryKey: ownerKeys.menu(slug) });
      await client.invalidateQueries({ queryKey: ownerKeys.venue(venueId) });
      toast.success(
        t('ownerMenu.import.savedToast', {
          count: result.createdCount + result.updatedCount,
        }),
      );
      onImported?.(result);
      close();
    },
    onError: (err) => {
      const msg = err instanceof Error ? err.message : t('ownerKit.saveFailed');
      setSubmitError(msg);
      toast.error(msg);
    },
  });

  const check = canApplyImport(items);
  const activeCount = items.filter((i) => i.selected && i.mergeAction !== 'skip').length;

  const title =
    stage === 'choose'
      ? t('ownerMenu.import.title')
      : stage === 'reading'
        ? t('ownerMenu.import.readingHeader')
        : t('ownerMenu.import.reviewTitle');

  const subtitle =
    stage === 'choose'
      ? t('ownerMenu.import.subtitle')
      : stage === 'review'
        ? t('ownerMenu.import.reviewSubtitle')
        : undefined;

  const footer =
    stage === 'review' ? (
      <View style={styles.footer}>
        {submitError ? (
          <Text variant="caption" accessibilityLiveRegion="polite" style={{ color: theme.error }}>
            {submitError}
          </Text>
        ) : !check.ok && check.reason === 'missing_price' ? (
          <Text variant="caption" style={{ color: theme.error }}>
            {t('ownerMenu.import.needPrices', { count: check.missingPriceCount })}
          </Text>
        ) : null}
        <View style={styles.footerRow}>
          <Button label={t('common.back')} tone="ghost" size="md" onPress={reset} />
          <View style={styles.footerPrimary}>
            <Button
              label={t('ownerMenu.import.saveDishes', { count: activeCount })}
              loading={apply.isPending}
              disabled={!check.ok}
              onPress={() => apply.mutate()}
            />
          </View>
        </View>
      </View>
    ) : undefined;

  return (
    <ModalSheet
      visible={visible}
      onClose={close}
      title={title}
      subtitle={subtitle}
      drawer
      footer={footer}
    >
      {stage === 'choose' ? (
        <ImportMethodStep
          key={initialMode}
          venueId={venueId}
          currency={currency}
          currencySymbol={currencySymbol}
          initialMode={initialMode}
          busy={start.isPending}
          serverError={submitError}
          onClearError={() => setSubmitError(null)}
          onDishPhotos={
            onDishPhotos
              ? (photos) => {
                  close();
                  onDishPhotos(photos);
                }
              : undefined
          }
          onAddSingleDish={
            onAddSingleDish
              ? () => {
                  close();
                  onAddSingleDish();
                }
              : undefined
          }
          onStart={(req) => start.mutate(req)}
        />
      ) : null}
      {stage === 'reading' && job ? (
        <ImportReadingStep
          job={job}
          onCancel={reset}
          onRetry={() => {
            if (lastRequest) start.mutate(lastRequest);
            else reset();
          }}
        />
      ) : null}
      {stage === 'review' && job ? (
        <ImportReviewStep
          job={job}
          items={items}
          answers={answers}
          currencySymbol={currencySymbol}
          onItemsChange={setItems}
          onAnswer={(qId, optId) => setAnswers((prev) => ({ ...prev, [qId]: optId }))}
        />
      ) : null}
    </ModalSheet>
  );
}

const styles = StyleSheet.create({
  footer: { gap: tokens.space[2] },
  footerRow: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  footerPrimary: { flex: 1 },
});
