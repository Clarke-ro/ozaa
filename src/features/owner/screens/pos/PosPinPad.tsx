import { useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useRouter, type Href } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { Delete, Phone } from 'lucide-react-native';
import { api, ownerAuth, setAccessToken } from '@/lib/api';
import { parseGhanaPhone } from '@/lib/phone';
import { useOwnerSession } from '@/features/session';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { useTheme } from '@/ui/theme';
import { canOpen, homeHrefForRole } from '../../chrome/nav';
import { CravinsMark, Field, toast } from '../../kit';
import { getPosDeviceId } from '../../pos/deviceId';
import { isPinComplete, PIN_LENGTH, pressPinKey, type PinPadKey } from '../../pos/pinPad';

const ROWS: PinPadKey[][] = [
  ['1', '2', '3'],
  ['4', '5', '6'],
  ['7', '8', '9'],
  ['clear', '0', 'back'],
];

type Mode = 'switch' | 'setup';

/**
 * 4-digit staff PIN pad for counter tablets: lets cashiers switch sessions quickly via
 * POST /auth/pin/login or bind their own 4-digit PIN on this device via PUT /auth/pin.
 */
export function PosPinPad({
  venueId,
  cashierName,
  onDone,
  onBack,
}: {
  venueId: string;
  cashierName: string;
  onDone: () => void;
  onBack: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const router = useRouter();
  const saveOwner = useOwnerSession((s) => s.saveOwner);
  const clearOwner = useOwnerSession((s) => s.clearOwner);
  const [mode, setMode] = useState<Mode>('switch');
  const [phone, setPhone] = useState('');
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const tapKey = (key: PinPadKey) => {
    if (busy) return;
    setError(null);
    setPin((prev) => pressPinKey(prev, key));
  };

  const submit = async () => {
    if (!isPinComplete(pin) || busy) return;
    setError(null);
    setBusy(true);
    try {
      const deviceId = await getPosDeviceId();
      if (mode === 'setup') {
        await api.setStaffPin({ pin, deviceId });
        toast.success(t('ownerPos.pinSaved'));
        setPin('');
        onDone();
        return;
      }
      const parsed = parseGhanaPhone(phone);
      if (!parsed) {
        setError(t('ownerPos.pinPhoneInvalid'));
        setBusy(false);
        return;
      }
      const { signInToken } = await api.loginWithPin({ phone: parsed.phone, pin, deviceId });
      await ownerAuth.signInWithTicket(signInToken);
      const token = await ownerAuth.getToken({ fresh: true });
      if (!token) throw new Error('Missing session token');
      setAccessToken(token);
      const me = await api.getMe();
      const target = me.venues.find((v) => v.venueId === venueId) ?? me.venues[0];
      if (!target) throw new Error('No venue membership');
      saveOwner({
        accessToken: token,
        venueId: target.venueId,
        role: target.role,
        firstName: me.firstName,
      });
      toast.success(t('ownerPos.switchedTo', { name: me.firstName }));
      setPin('');
      onDone();
      if (!canOpen(target.role, '/owner/pos')) {
        router.replace(homeHrefForRole(target.role) as Href);
      }
    } catch {
      setError(mode === 'setup' ? t('ownerPos.pinSaveFailed') : t('ownerPos.pinWrong'));
      setPin('');
    } finally {
      setBusy(false);
    }
  };

  const useEmailInstead = () => {
    void ownerAuth.signOut().catch(() => undefined);
    clearOwner();
    router.replace('/owner/login');
  };

  return (
    <View style={[styles.card, { backgroundColor: theme.surface, borderColor: theme.line }]}>
      <View style={styles.head}>
        <CravinsMark size={32} />
        <Text variant="display-m" accessibilityRole="header">
          {mode === 'switch' ? t('ownerPos.switchCashier') : t('ownerPos.setMyPin')}
        </Text>
        <View style={[styles.pill, { backgroundColor: theme.wash }]}>
          <Text variant="caption" style={{ color: theme.muted }}>
            {t('ownerPos.signedInAs', { name: cashierName })}
          </Text>
        </View>
      </View>

      <View style={styles.tabs}>
        {(['switch', 'setup'] as const).map((tab) => {
          const active = mode === tab;
          return (
            <Pressable
              key={tab}
              accessibilityRole="tab"
              accessibilityState={{ selected: active }}
              onPress={() => {
                setMode(tab);
                setPin('');
                setError(null);
              }}
              style={[
                styles.tab,
                {
                  backgroundColor: active ? theme.text : theme.wash,
                  borderColor: active ? theme.text : theme.line,
                },
              ]}
            >
              <Text variant="caption" style={{ color: active ? theme.white : theme.text }}>
                {tab === 'switch' ? t('ownerPos.switchTab') : t('ownerPos.setPinTab')}
              </Text>
            </Pressable>
          );
        })}
      </View>

      {mode === 'switch' ? (
        <Field
          icon={Phone}
          label={t('ownerPos.staffPhone')}
          value={phone}
          onChangeText={(text) => {
            setPhone(text);
            setError(null);
          }}
          placeholder="024 123 4567"
          keyboardType="phone-pad"
        />
      ) : null}

      <View style={styles.dots} accessibilityLabel={t('ownerPos.pinLabel')}>
        {Array.from({ length: PIN_LENGTH }, (_, idx) => {
          const filled = idx < pin.length;
          return (
            <View
              key={idx}
              style={[
                styles.dotBox,
                {
                  borderColor: filled ? theme.text : theme.line,
                  backgroundColor: theme.white,
                },
              ]}
            >
              {filled ? <View style={[styles.dot, { backgroundColor: theme.text }]} /> : null}
            </View>
          );
        })}
      </View>

      {error ? (
        <Text variant="caption" style={[styles.center, { color: theme.error }]}>
          {error}
        </Text>
      ) : null}

      <View style={styles.pad}>
        {ROWS.map((row, r) => (
          <View key={r} style={styles.row}>
            {row.map((key) => (
              <Pressable
                key={key}
                accessibilityRole="button"
                accessibilityLabel={
                  key === 'clear'
                    ? t('ownerPos.clear')
                    : key === 'back'
                      ? t('ownerPos.backspace')
                      : key
                }
                onPress={() => tapKey(key)}
                style={({ pressed }) => [
                  styles.key,
                  {
                    backgroundColor: pressed ? theme.wash : theme.white,
                    borderColor: theme.line,
                  },
                ]}
              >
                {key === 'back' ? (
                  <Delete size={18} color={theme.text} strokeWidth={2} />
                ) : (
                  <Text variant={key === 'clear' ? 'caption' : 'title'}>
                    {key === 'clear' ? t('ownerPos.clear') : key}
                  </Text>
                )}
              </Pressable>
            ))}
          </View>
        ))}
      </View>

      <Button
        label={mode === 'switch' ? t('ownerPos.unlockWithPin') : t('ownerPos.savePin')}
        onPress={() => void submit()}
        disabled={!isPinComplete(pin)}
        loading={busy}
      />

      <View style={styles.links}>
        <Pressable accessibilityRole="button" onPress={onBack}>
          <Text variant="caption" style={{ color: theme.muted }}>
            {t('ownerPos.backToWelcome')}
          </Text>
        </Pressable>
        <Pressable accessibilityRole="button" onPress={useEmailInstead}>
          <Text variant="caption" style={{ color: theme.muted }}>
            {t('ownerPos.signInCodeInstead')}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    width: '100%',
    maxWidth: 420,
    borderRadius: tokens.radius.lg,
    borderWidth: 1,
    padding: tokens.space[6],
    gap: tokens.space[4],
  },
  head: { alignItems: 'center', gap: tokens.space[2] },
  pill: {
    paddingHorizontal: tokens.space[3],
    paddingVertical: tokens.space[1],
    borderRadius: tokens.radius.sm,
  },
  tabs: { flexDirection: 'row', gap: tokens.space[2] },
  tab: {
    flex: 1,
    minHeight: 36,
    borderRadius: tokens.radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dots: { flexDirection: 'row', justifyContent: 'center', gap: tokens.space[3] },
  dotBox: {
    width: 52,
    height: 52,
    borderRadius: tokens.radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  dot: { width: 12, height: 12, borderRadius: 6 },
  pad: { gap: tokens.space[2] },
  row: { flexDirection: 'row', gap: tokens.space[2] },
  key: {
    flex: 1,
    height: 48,
    borderRadius: tokens.radius.sm,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  center: { textAlign: 'center' },
  links: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingTop: tokens.space[1],
  },
});
