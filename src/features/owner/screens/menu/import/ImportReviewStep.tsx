import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import Eye from 'lucide-react-native/icons/eye';
import Layers from 'lucide-react-native/icons/layers';
import type { MenuImportItem, MenuImportJob } from '@/lib/api/types';
import { summarizeImport } from '@/lib/menuImport/mergeImportItems';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { VenueImage } from '@/ui/VenueImage';
import { fontFamily, useTheme } from '@/ui/theme';
import { Chips, FilterChipBar, ToneTag } from '../../../kit';
import { ImportReviewRow } from './ImportReviewRow';

type ReviewFilter = 'all' | 'flagged' | 'matches';

/**
 * Review & Smart Merge step: summary strip, optional clarifying question, shared Add-On Library
 * preview, optional source-photo peek, and visual dish preview cards with pre-filled inline editing.
 */
export function ImportReviewStep({
  job,
  items,
  answers,
  currencySymbol,
  onItemsChange,
  onAnswer,
}: {
  job: MenuImportJob;
  items: MenuImportItem[];
  answers: Record<string, string>;
  currencySymbol: string;
  onItemsChange: (next: MenuImportItem[]) => void;
  onAnswer: (questionId: string, optionId: string) => void;
}) {
  const { t } = useTranslation();
  const theme = useTheme();
  const [filter, setFilter] = useState<ReviewFilter>('all');
  const [showPreview, setShowPreview] = useState(false);

  const summary = summarizeImport(items, job.modifierGroups);
  const previewUrl = job.files.find((f) => Boolean(f.previewUrl))?.previewUrl ?? null;

  const visible = items.filter((item) => {
    if (filter === 'flagged') return item.confidence !== 'high' || item.pricePesewas === null;
    if (filter === 'matches') return Boolean(item.duplicateOfItemId);
    return true;
  });

  const updateItem = (next: MenuImportItem) =>
    onItemsChange(items.map((row) => (row.key === next.key ? next : row)));

  return (
    <View style={styles.stack}>
      <View style={[styles.summaryBar, { backgroundColor: theme.wash, borderColor: theme.line }]}>
        <Text variant="caption" style={[styles.strong, { color: theme.text }]}>
          {t('ownerMenu.import.summary', {
            dishes: summary.totalItems,
            sections: summary.categoriesCount,
          })}
        </Text>
        <View style={styles.summaryTags}>
          {summary.flaggedCount > 0 ? (
            <ToneTag
              label={t('ownerMenu.import.flaggedCount', { count: summary.flaggedCount })}
              tone="order"
            />
          ) : null}
          {summary.duplicatesCount > 0 ? (
            <ToneTag
              label={t('ownerMenu.import.matchCount', { count: summary.duplicatesCount })}
              tone="info"
            />
          ) : null}
          {previewUrl ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => setShowPreview((open) => !open)}
              style={[
                styles.previewToggle,
                { borderColor: theme.line, backgroundColor: theme.surface },
              ]}
            >
              <Eye size={13} color={theme.text} />
              <Text variant="caption" style={[styles.strong, { color: theme.text }]}>
                {t(showPreview ? 'ownerMenu.import.hideOriginal' : 'ownerMenu.import.viewOriginal')}
              </Text>
            </Pressable>
          ) : null}
        </View>
      </View>

      {showPreview && previewUrl ? (
        <View style={[styles.previewBox, { borderColor: theme.line, backgroundColor: theme.wash }]}>
          <VenueImage
            url={previewUrl}
            alt={t('ownerMenu.import.originalAlt')}
            style={styles.previewImg}
          />
        </View>
      ) : null}

      {job.questions.map((question) => (
        <View
          key={question.id}
          style={[styles.card, { borderColor: theme.line, backgroundColor: theme.surface }]}
        >
          <Text variant="body-strong">{question.prompt}</Text>
          <Chips
            single
            label={question.prompt}
            selected={answers[question.id] ? [answers[question.id]!] : []}
            onChange={(next) => {
              if (next[0]) onAnswer(question.id, next[0]);
            }}
            options={question.options.map((opt) => ({ id: opt.id, label: opt.label }))}
          />
        </View>
      ))}

      {job.modifierGroups.length > 0 ? (
        <View
          style={[styles.addonStrip, { borderColor: theme.line, backgroundColor: theme.surface }]}
        >
          <View style={styles.addonHead}>
            <Layers size={14} color={theme.muted} />
            <Text variant="caption" style={[styles.strong, { color: theme.muted }]}>
              {t('ownerMenu.import.sharedAddOns')}
            </Text>
          </View>
          <View style={styles.addonTags}>
            {job.modifierGroups.map((group) => (
              <ToneTag
                key={group.key}
                label={`${group.name} (${group.options.length})`}
                tone={group.existingGroupId ? 'info' : 'bill'}
              />
            ))}
          </View>
        </View>
      ) : null}

      <FilterChipBar<ReviewFilter>
        label={t('ownerMenu.import.filterLabel')}
        value={filter}
        onChange={setFilter}
        options={[
          { id: 'all', label: t('ownerMenu.import.filterAll', { count: items.length }) },
          ...(summary.flaggedCount > 0
            ? [
                {
                  id: 'flagged' as const,
                  label: t('ownerMenu.import.filterFlagged', { count: summary.flaggedCount }),
                },
              ]
            : []),
          ...(summary.duplicatesCount > 0
            ? [
                {
                  id: 'matches' as const,
                  label: t('ownerMenu.import.filterMatches', { count: summary.duplicatesCount }),
                },
              ]
            : []),
        ]}
      />

      <View style={styles.list}>
        {visible.map((item) => (
          <ImportReviewRow
            key={item.key}
            item={item}
            currencySymbol={currencySymbol}
            onChange={updateItem}
          />
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: tokens.space[3] },
  summaryBar: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: tokens.space[2],
    padding: tokens.space[3],
    borderRadius: 10,
    borderWidth: 1,
  },
  summaryTags: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: 6 },
  previewToggle: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 6,
    borderWidth: 1,
  },
  previewBox: {
    height: 180,
    borderRadius: 10,
    borderWidth: 1,
    overflow: 'hidden',
  },
  previewImg: { width: '100%', height: '100%' },
  card: {
    gap: tokens.space[3],
    padding: tokens.space[3],
    borderRadius: 10,
    borderWidth: 1,
  },
  addonStrip: {
    gap: tokens.space[2],
    padding: tokens.space[3],
    borderRadius: 10,
    borderWidth: 1,
  },
  addonHead: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  addonTags: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  list: { gap: tokens.space[2] },
  strong: { fontFamily: fontFamily.strong },
});
