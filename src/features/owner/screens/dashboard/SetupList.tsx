import { Pressable, StyleSheet } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { ChevronRight, Circle } from 'lucide-react-native';
import { useOwnerSession } from '@/features/session';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { useSetupChecklist } from '../../data/useSetupChecklist';
import { ListCard } from '../../kit';
import { Band } from './Band';
import { SectionHead } from './SectionHead';

const c = tokens.owner.controls;

/**
 * "Complete your setup": progress percentage in a small orange badge, then one clean hairline
 * ListCard of remaining steps. A finished step drops off, and the whole section disappears once
 * every step is done. Owners only.
 */
export function SetupList() {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const venueId = useOwnerSession((state) => state.venueId) ?? '';
  const role = useOwnerSession((state) => state.role);
  const list = useSetupChecklist(role === 'owner' ? venueId : '');
  if (!list || list.next === null) return null;
  const todo = list.steps.filter((step) => !step.done);

  return (
    <Band>
      <SectionHead
        title={t('ownerDash.setup.title')}
        badge={t('ownerDash.setup.badge', { percent: list.percent })}
      />
      <ListCard>
        {todo.map((step) => {
          const label = t(`ownerDash.setup.steps.${step.id}`);
          return (
            <Pressable
              key={step.id}
              accessibilityRole="button"
              accessibilityLabel={`${label}, ${t('ownerDash.setup.todo')}`}
              onPress={() => router.push(step.href as Href)}
              style={({ pressed }) => [styles.row, pressed && { backgroundColor: theme.wash }]}
            >
              <Circle size={20} color={theme.meta} strokeWidth={1.8} />
              <Text variant="body" numberOfLines={2} style={styles.label}>
                {label}
              </Text>
              <ChevronRight size={18} color={theme.meta} />
            </Pressable>
          );
        })}
      </ListCard>
    </Band>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[3],
    minHeight: 54,
    paddingHorizontal: c.cardPadding,
    paddingVertical: tokens.space[2],
  },
  label: {
    flex: 1,
    minWidth: 0,
    fontSize: 14,
    lineHeight: 20,
  },
});
