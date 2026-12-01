import { StyleSheet, View } from 'react-native';
import type { StaffMember } from '@/lib/api/types';
import { STATUS_TONES } from '@/theme/palette';
import { Text } from '@/ui/Text';
import { fontFamily, useTheme } from '@/ui/theme';

/** A person's initials in a circle, with a green dot while they are on shift. */
export function StaffAvatar({ member, size = 44 }: { member: StaffMember; size?: number }) {
  const theme = useTheme();
  const tones = STATUS_TONES[theme.scheme];
  const initials = [member.firstName, member.lastName]
    .filter(Boolean)
    .map((part) => part?.slice(0, 1).toUpperCase())
    .join('');
  return (
    <View
      style={[
        styles.avatar,
        { width: size, height: size, borderRadius: size / 2, backgroundColor: theme.tint },
      ]}
    >
      <Text style={[styles.initials, { color: theme.badgeInk }]}>{initials}</Text>
      {member.onShift ? (
        <View
          style={[styles.dot, { backgroundColor: tones.success.line, borderColor: theme.surface }]}
        />
      ) : null}
    </View>
  );
}

/** "Ama Owusu" from the first and last name. */
export function staffName(member: StaffMember): string {
  return [member.firstName, member.lastName].filter(Boolean).join(' ');
}

const styles = StyleSheet.create({
  avatar: { alignItems: 'center', justifyContent: 'center' },
  initials: { fontSize: 14, lineHeight: 20, fontFamily: fontFamily.strong },
  dot: {
    position: 'absolute',
    right: -1,
    bottom: -1,
    width: 12,
    height: 12,
    borderRadius: 6,
    borderWidth: 2,
  },
});
