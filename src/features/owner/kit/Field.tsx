import type { LucideIcon } from 'lucide-react-native';
import { View, type TextInputProps } from 'react-native';
import { tokens } from '@/theme/tokens';
import { makeStyles } from '@/ui/makeStyles';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { useTheme } from '@/ui/theme';
import { useFocusRing } from '@/ui/useFocusRing';

/** Labelled text field used by every owner form. The label is also the accessibility name. */
export function Field({
  label,
  hint,
  error,
  icon: Icon,
  style,
  onFocus,
  onBlur,
  ...rest
}: TextInputProps & { label: string; hint?: string; error?: string; icon?: LucideIcon }) {
  const styles = useStyles();
  const theme = useTheme();
  const focus = useFocusRing({ onFocus, onBlur });
  const borderColor = error ? theme.error : theme.line;
  return (
    <View style={styles.wrap}>
      <Text variant="body-strong" style={{ fontSize: 14, lineHeight: 20, color: theme.muted }}>
        {label}
      </Text>
      {Icon ? (
        <View
          style={[
            styles.iconBox,
            { borderColor },
            rest.multiline && styles.iconBoxMulti,
            focus.ring,
          ]}
        >
          <View style={[styles.iconWrap, rest.multiline && styles.iconWrapMulti]}>
            <Icon size={17} color={theme.meta} strokeWidth={2} />
          </View>
          <TextField
            inBox
            accessibilityLabel={label}
            placeholderTextColor={theme.meta}
            {...rest}
            {...focus.focusProps}
            style={[
              styles.innerInput,
              { color: theme.text },
              rest.multiline && styles.innerMulti,
              style,
            ]}
          />
        </View>
      ) : (
        <TextField
          accessibilityLabel={label}
          placeholderTextColor={theme.meta}
          {...rest}
          onFocus={onFocus}
          onBlur={onBlur}
          style={[
            styles.input,
            { borderColor, color: theme.text },
            rest.multiline && styles.multi,
            style,
          ]}
        />
      )}
      {error ? (
        <Text variant="caption" style={{ color: theme.error }}>
          {error}
        </Text>
      ) : hint ? (
        <Text variant="caption" style={{ color: theme.meta }}>
          {hint}
        </Text>
      ) : null}
    </View>
  );
}

const useStyles = makeStyles((theme) => ({
  // Grows to share a row with another field, but keeps its own height in a column.
  wrap: { gap: tokens.space[2], flexGrow: 1, flexShrink: 1, flexBasis: 'auto', minWidth: 120 },
  input: {
    // Fields: 48 px tall, 8 px corners like the buttons, 15 px text.
    minHeight: tokens.owner.controls.height,
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
    paddingHorizontal: tokens.space[4] + 2,
    fontFamily: theme.fonts.regular,
    fontSize: 15,
    backgroundColor: theme.surface,
  },
  multi: {
    minHeight: 96,
    paddingTop: tokens.space[3],
    textAlignVertical: 'top',
  },
  iconBox: {
    flexDirection: 'row',
    alignItems: 'center',
    minHeight: tokens.owner.controls.height,
    borderWidth: 1,
    borderRadius: tokens.owner.controls.radius,
    backgroundColor: theme.surface,
    overflow: 'hidden',
  },
  iconBoxMulti: {
    alignItems: 'flex-start',
    minHeight: 96,
  },
  iconWrap: {
    paddingLeft: tokens.space[3] + 2,
    paddingRight: tokens.space[2] + 2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  iconWrapMulti: {
    paddingTop: tokens.space[3] + 2,
  },
  // Full 44px+ inner input height prevents Playwright a11y target shrink inside flex rows.
  innerInput: {
    flex: 1,
    minWidth: 0,
    height: '100%',
    minHeight: tokens.owner.controls.height - 2,
    paddingRight: tokens.space[4],
    fontFamily: theme.fonts.regular,
    fontSize: 15,
  },
  innerMulti: {
    minHeight: 94,
    paddingTop: tokens.space[3],
    paddingBottom: tokens.space[3],
    textAlignVertical: 'top',
  },
}));
