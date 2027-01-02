import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { TextField } from '@/ui/TextField';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react-native';
import { api } from '@/lib/api';
import type { RecipeLine } from '@/lib/api/types';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { ownerKeys } from '../../data/keys';
import { ConfirmDialog, ModalSheet, cardStyle, toast } from '../../kit';
import { amountText, parseAmount } from '../../stock/amount';
import { useStockWords } from './useStockWords';

/**
 * A dish's recipe (canvas Stock 3): what one portion uses, how many portions the stock covers,
 * and which ingredient runs out first. "+ Add ingredient" is in the page header (`adding` opens
 * the picker). Each change saves straight away: an amount when the field is left.
 */
export function RecipeSection({
  venueId,
  menuItemId,
  adding,
  onAddingDone,
}: {
  venueId: string;
  menuItemId: string;
  adding: boolean;
  onAddingDone: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const client = useQueryClient();
  const words = useStockWords();
  const recipe = useQuery({
    queryKey: ownerKeys.recipe(venueId, menuItemId),
    queryFn: () => api.ownerGetRecipe(venueId, menuItemId),
  });
  const stock = useQuery({
    queryKey: ownerKeys.stock(venueId),
    queryFn: () => api.ownerListIngredients(venueId),
  });
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [removing, setRemoving] = useState<{ line: RecipeLine; name: string } | null>(null);
  const save = useMutation({
    mutationFn: (lines: RecipeLine[]) => api.ownerSetRecipe(venueId, menuItemId, { lines }),
    onSuccess: () => {
      setRemoving(null);
      void client.invalidateQueries({ queryKey: ownerKeys.stock(venueId) });
    },
    onError: () => toast.error(t('ownerStock.changeSheet.failed')),
  });

  const lines = recipe.data?.lines ?? [];
  const ingredients = stock.data?.items ?? [];
  const byId = new Map(ingredients.map((i) => [i.id, i]));
  const unused = ingredients.filter((i) => !lines.some((l) => l.ingredientId === i.id));
  const limiting = recipe.data?.limitingIngredientId
    ? byId.get(recipe.data.limitingIngredientId)
    : undefined;
  const left = recipe.data?.portionsLeft ?? null;

  const commitAmount = (id: string) => {
    const text = drafts[id];
    if (text === undefined) return;
    const amount = parseAmount(text);
    if (amount === null || amount <= 0) {
      toast.error(t('ownerStock.recipe.errAmount'));
      return;
    }
    save.mutate(lines.map((l) => (l.ingredientId === id ? { ...l, amount } : l)));
  };

  return (
    <View style={styles.section}>
      <View style={styles.copy}>
        <Text variant="title" accessibilityRole="header">
          {t('ownerStock.recipe.title')}
        </Text>
        <Text variant="caption" style={{ color: theme.muted }}>
          {t('ownerStock.recipe.lead')}
        </Text>
      </View>
      {lines.length === 0 ? (
        <Text variant="body" style={{ color: theme.muted }}>
          {t('ownerStock.recipe.none')}
        </Text>
      ) : (
        <View style={[cardStyle(theme), styles.card]}>
          {lines.map((line, i) => {
            const item = byId.get(line.ingredientId);
            const name = item?.name ?? '';
            const enough = item ? Math.floor((item.onHand * 1000) / (line.amount * 1000)) : 0;
            return (
              <View
                key={line.ingredientId}
                style={[styles.row, i > 0 && { borderTopWidth: 1, borderTopColor: theme.line }]}
              >
                <Text variant="body-strong" style={styles.flex} numberOfLines={1}>
                  {name}
                </Text>
                <TextField
                  accessibilityLabel={t('ownerStock.recipe.amountFor', { name })}
                  value={drafts[line.ingredientId] ?? amountText(line.amount)}
                  onChangeText={(text) => setDrafts({ ...drafts, [line.ingredientId]: text })}
                  onBlur={() => commitAmount(line.ingredientId)}
                  onSubmitEditing={() => commitAmount(line.ingredientId)}
                  keyboardType="decimal-pad"
                  style={[styles.amount, { borderColor: theme.line, color: theme.text }]}
                />
                <Text variant="caption" style={[styles.unit, { color: theme.muted }]}>
                  {item ? words.unitName(item.unit) : ''}
                </Text>
                <Text
                  variant="caption"
                  style={[
                    styles.enough,
                    { color: item?.id === limiting?.id ? theme.text : theme.muted },
                  ]}
                >
                  {t('ownerStock.recipe.enough', { count: enough })}
                </Text>
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={t('ownerStock.recipe.remove', { name })}
                  onPress={() => setRemoving({ line, name })}
                  style={[styles.remove, { borderColor: theme.line }]}
                >
                  <X size={16} color={theme.text} />
                </Pressable>
              </View>
            );
          })}
        </View>
      )}
      {left !== null && limiting ? (
        <View style={[styles.summary, { backgroundColor: theme.wash }]}>
          <Text variant="body-strong">{t('ownerStock.recipe.left', { count: left })}</Text>
          <Text variant="body">{t('ownerStock.recipe.runsOut', { name: limiting.name })}</Text>
        </View>
      ) : null}
      {adding ? (
        <ModalSheet
          visible
          onClose={onAddingDone}
          maxWidth={480}
          title={t('ownerStock.recipe.pick')}
        >
          {unused.length === 0 ? (
            <Text variant="body" style={{ color: theme.muted }}>
              {t('ownerStock.recipe.noIngredients')}
            </Text>
          ) : (
            unused.map((item) => (
              <Pressable
                key={item.id}
                accessibilityRole="button"
                onPress={() => {
                  save.mutate([...lines, { ingredientId: item.id, amount: 1 }]);
                  onAddingDone();
                }}
                style={({ pressed }) => [
                  styles.pick,
                  {
                    borderColor: theme.line,
                    backgroundColor: pressed ? theme.wash : theme.surface,
                  },
                ]}
              >
                <Text variant="body-strong">{item.name}</Text>
                <Text variant="caption" style={{ color: theme.muted }}>
                  {words.amount(item.onHand, item.unit)}
                </Text>
              </Pressable>
            ))
          )}
        </ModalSheet>
      ) : null}
      <ConfirmDialog
        visible={removing !== null}
        destructive
        title={t('ownerStock.recipe.removeTitle', { name: removing?.name ?? '' })}
        message={t('ownerStock.recipe.removeBody')}
        confirmLabel={t('ownerStaff.removeConfirm')}
        loading={save.isPending}
        onCancel={() => setRemoving(null)}
        onConfirm={() => removing && save.mutate(lines.filter((l) => l !== removing.line))}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  section: { gap: tokens.space[3], maxWidth: 720 },
  copy: { gap: 2 },
  card: { overflow: 'hidden' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    paddingHorizontal: tokens.space[4],
    paddingVertical: tokens.space[3],
  },
  flex: { flex: 1, minWidth: 0 },
  amount: {
    width: 84,
    height: 40,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: tokens.space[3],
    textAlign: 'right',
  },
  unit: { width: 48 },
  enough: { width: 110, textAlign: 'right' },
  remove: {
    width: 36,
    height: 36,
    borderRadius: 18,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  summary: { padding: tokens.space[4], borderRadius: 14, gap: 2 },
  pick: {
    minHeight: tokens.touchTarget + 8,
    paddingHorizontal: tokens.space[4],
    justifyContent: 'center',
    borderWidth: 1,
    borderRadius: 14,
    marginBottom: tokens.space[2],
  },
});
