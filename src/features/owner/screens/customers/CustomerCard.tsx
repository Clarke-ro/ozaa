import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { ChevronRight } from 'lucide-react-native';
import type { LoyaltyCustomerSummary } from '@/lib/api/types';
import { timeAgo } from '@/lib/time';
import { tokens } from '@/theme/tokens';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';
import { ToneTag, useRowCard } from '../../kit';
import { initialsOf } from './initials';
import { pickTag, TAG_TONE } from './customerTag';

/**
 * One loyalty member as a row (design canvas): initials, name with one coloured tag, the masked
 * phone, visits and stamps, and when they last came on the right. Opens their own page.
 */
export function CustomerCard({
  customer,
  stampsRequired,
  now,
  onOpen,
}: {
  customer: LoyaltyCustomerSummary;
  /** Stamps on a full card, for "7 of 8 stamps"; missing while the programme loads. */
  stampsRequired?: number;
  now: number;
  onOpen?: () => void;
}) {
  const theme = useTheme();
  const card = useRowCard();
  const { t } = useTranslation();
  const name = customer.name || customer.phoneMasked;
  const tag = pickTag(customer);
  const stamps = stampsRequired
    ? t('ownerMembers.stampsOf', { count: customer.stamps, total: stampsRequired })
    : t('ownerMembers.stamps', { count: customer.stamps });
  const last = customer.lastVisitAt ?? customer.lastStampAt;
  const content = (
    <>
      <View style={[styles.avatar, { backgroundColor: theme.wash }]}>
        <Text style={styles.initials}>{initialsOf(customer)}</Text>
      </View>
      <View style={styles.words}>
        <View style={styles.top}>
          <Text style={styles.name} numberOfLines={1}>
            {name}
          </Text>
          {tag ? <ToneTag label={t(`ownerMembers.tagOne.${tag}`)} tone={TAG_TONE[tag]} /> : null}
        </View>
        <Text style={[styles.sub, { color: theme.meta }]} numberOfLines={1}>
          {customer.phoneMasked}
        </Text>
      </View>
      <View style={styles.right}>
        <Text style={[styles.stamps, { color: theme.text }]} numberOfLines={1}>
          {stamps}
        </Text>
        <Text style={[styles.metaRight, { color: theme.meta }]} numberOfLines={1}>
          {last
            ? timeAgo(last, now, t)
            : t('ownerMembers.visits', { count: customer.visitCount ?? 0 })}
        </Text>
      </View>
      {onOpen ? <ChevronRight size={18} color={theme.meta} /> : null}
    </>
  );
  if (!onOpen) {
    return <View style={[card, styles.row]}>{content}</View>;
  }
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={name}
      accessibilityHint={t('ownerMembers.openHint')}
      onPress={onOpen}
      style={({ pressed, hovered }) => [
        card,
        styles.row,
        (pressed || hovered) && { backgroundColor: theme.wash },
      ]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[4],
    minHeight: 76,
    paddingVertical: 14,
    paddingLeft: tokens.owner.controls.cardPadding,
    paddingRight: tokens.space[4],
  },
  avatar: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  initials: { fontSize: 15, lineHeight: 20, fontFamily: fontFamily.strong },
  words: { flex: 1, minWidth: 0, gap: 2 },
  top: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: tokens.space[2] },
  name: { fontSize: 16, lineHeight: 22, fontFamily: fontFamily.strong },
  sub: { fontSize: 13.5, lineHeight: 18, fontVariant: ['tabular-nums'] },
  right: { alignItems: 'flex-end', gap: 2, flexShrink: 0 },
  stamps: {
    fontSize: 14,
    lineHeight: 20,
    fontFamily: fontFamily.strong,
    fontVariant: ['tabular-nums'],
    textAlign: 'right',
  },
  metaRight: { fontSize: 13, lineHeight: 18, textAlign: 'right' },
});
