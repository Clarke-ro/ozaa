import { Pressable, StyleSheet, View } from 'react-native';
import { TextField } from '@/ui/TextField';
import { useFocusRing } from '@/ui/useFocusRing';
import { useTranslation } from 'react-i18next';
import { Search, X } from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { fontFamily, useTheme } from '@/ui/theme';

/**
 * The rounded search box at the start of an owner toolbar row, with a clear button once something
 * is typed. `fixed` makes it 300 px wide, so the chips next to it get the rest of the row.
 */
export function SearchBox({
  value,
  onChange,
  label,
  fixed,
}: {
  value: string;
  onChange: (next: string) => void;
  /** The placeholder, also read out: "Search dishes". */
  label: string;
  fixed?: boolean;
}) {
  const theme = useTheme();
  const { ring, focusProps } = useFocusRing();
  const { t } = useTranslation();
  return (
    <View
      style={[
        styles.box,
        fixed && styles.fixed,
        { backgroundColor: theme.surface, borderColor: theme.line },
        ring,
      ]}
    >
      <Search size={16} color={theme.muted} />
      <TextField
        inBox
        {...focusProps}
        value={value}
        onChangeText={onChange}
        placeholder={label}
        placeholderTextColor={theme.meta}
        accessibilityLabel={label}
        returnKeyType="search"
        style={[styles.input, { color: theme.text }]}
      />
      {value ? (
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={t('ownerFeedback.clear')}
          onPress={() => onChange('')}
          hitSlop={tokens.space[2]}
        >
          <X size={18} color={theme.muted} />
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  // A 40 px pill with a 1 px edge.
  box: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    height: 40,
    paddingHorizontal: 14,
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
  },
  fixed: { flexGrow: 0, flexShrink: 0, flexBasis: 300 },
  input: { flex: 1, minWidth: 0, height: 40, fontFamily: fontFamily.regular, fontSize: 15 },
});
