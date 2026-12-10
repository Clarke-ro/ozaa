import { useState, type ReactNode } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import { Building2, Globe, MapPin, Phone, Store } from 'lucide-react-native';
import { api } from '@/lib/api';
import { ApiError } from '@/lib/api/errors';
import type { StaffUser } from '@/lib/api/types';
import { parseGhanaPhone } from '@/lib/phone';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { useTheme } from '@/ui/theme';
import { CravinsMark } from './kit';
import { isValidSlug, slugifyVenueName } from './onboarding';

/**
 * Self-serve "Create your restaurant" form shown right after a new owner verifies their Clerk
 * code when they don't belong to any Cravins team yet. Calls POST /owner/onboarding.
 */
export function OnboardingForm({
  onCreated,
  onSignOut,
}: {
  onCreated: (user: StaffUser) => void;
  onSignOut: () => void;
}) {
  const theme = useTheme();
  const { t } = useTranslation();
  const [businessName, setBusinessName] = useState('');
  const [businessTouched, setBusinessTouched] = useState(false);
  const [venueName, setVenueName] = useState('');
  const [slug, setSlug] = useState('');
  const [slugTouched, setSlugTouched] = useState(false);
  const [area, setArea] = useState('');
  const [phone, setPhone] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleVenueChange = (next: string) => {
    setVenueName(next);
    if (!slugTouched) setSlug(slugifyVenueName(next));
    if (!businessTouched) setBusinessName(next);
    setError(null);
  };

  const parsedPhone = parseGhanaPhone(phone);
  const canSubmit =
    businessName.trim().length >= 2 &&
    venueName.trim().length >= 2 &&
    isValidSlug(slug) &&
    area.trim().length >= 2 &&
    Boolean(parsedPhone);

  const submit = async () => {
    if (!canSubmit || !parsedPhone || busy) return;
    setError(null);
    setBusy(true);
    try {
      const created = await api.ownerOnboard({
        businessName: businessName.trim(),
        venueName: venueName.trim(),
        slug: slug.trim().toLowerCase(),
        area: area.trim(),
        phone: parsedPhone.phone,
      });
      onCreated(created);
    } catch (caught) {
      if (caught instanceof ApiError && caught.code === 'slug_taken') {
        setError(t('ownerOnboarding.slugTaken'));
      } else if (caught instanceof ApiError && caught.code === 'reserved_slug') {
        setError(t('ownerOnboarding.slugReserved'));
      } else {
        setError(t('ownerOnboarding.failed'));
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={styles.form}>
      <View style={styles.brandRow}>
        <CravinsMark size={36} />
        <Text variant="title">{t('owner.loginBrand')}</Text>
      </View>

      <View style={styles.head}>
        <Text variant="display-m" accessibilityRole="header">
          {t('ownerOnboarding.title')}
        </Text>
        <Text variant="body" style={{ color: theme.muted }}>
          {t('ownerOnboarding.subtitle')}
        </Text>
      </View>

      <View style={styles.fields}>
        <IconField
          label={t('ownerOnboarding.venueName')}
          icon={<Store size={17} color={theme.meta} strokeWidth={2} />}
          value={venueName}
          onChangeText={handleVenueChange}
          placeholder="Osu Grill House"
        />
        <IconField
          label={t('ownerOnboarding.businessName')}
          icon={<Building2 size={17} color={theme.meta} strokeWidth={2} />}
          value={businessName}
          onChangeText={(text) => {
            setBusinessTouched(true);
            setBusinessName(text);
            setError(null);
          }}
          placeholder="Osu Grill Group"
        />
        <View style={styles.group}>
          <Text variant="caption" style={{ color: theme.muted }}>
            {t('ownerOnboarding.menuLink')}
          </Text>
          <View
            style={[styles.inputBox, { borderColor: theme.line, backgroundColor: theme.white }]}
          >
            <Globe size={17} color={theme.meta} strokeWidth={2} />
            <Text variant="body" style={{ color: theme.meta }}>
              cravins.app/
            </Text>
            <TextField
              inBox
              accessibilityLabel={t('ownerOnboarding.menuLink')}
              value={slug}
              onChangeText={(text) => {
                setSlugTouched(true);
                setSlug(text.toLowerCase().replace(/[^a-z0-9-]/g, ''));
                setError(null);
              }}
              placeholder="osu-grill-house"
              placeholderTextColor={theme.meta}
              autoCapitalize="none"
              autoCorrect={false}
              style={styles.flexInput}
            />
          </View>
        </View>
        <IconField
          label={t('ownerOnboarding.area')}
          icon={<MapPin size={17} color={theme.meta} strokeWidth={2} />}
          value={area}
          onChangeText={(text) => {
            setArea(text);
            setError(null);
          }}
          placeholder="Osu, Accra"
        />
        <IconField
          label={t('ownerOnboarding.phone')}
          icon={<Phone size={17} color={theme.meta} strokeWidth={2} />}
          value={phone}
          onChangeText={(text) => {
            setPhone(text);
            setError(null);
          }}
          placeholder="024 123 4567"
          keyboardType="phone-pad"
        />
      </View>

      {error ? (
        <Text variant="caption" style={{ color: theme.error }}>
          {error}
        </Text>
      ) : null}

      <Button
        label={t('ownerOnboarding.submit')}
        onPress={() => void submit()}
        disabled={!canSubmit}
        loading={busy}
      />

      <Pressable accessibilityRole="button" onPress={onSignOut} style={styles.signOut}>
        <Text variant="caption" style={{ color: theme.muted }}>
          {t('ownerOnboarding.signOut')}
        </Text>
      </Pressable>
    </View>
  );
}

function IconField({
  label,
  icon,
  value,
  onChangeText,
  placeholder,
  keyboardType,
}: {
  label: string;
  icon: ReactNode;
  value: string;
  onChangeText: (text: string) => void;
  placeholder: string;
  keyboardType?: 'default' | 'phone-pad';
}) {
  const theme = useTheme();
  return (
    <View style={styles.group}>
      <Text variant="caption" style={{ color: theme.muted }}>
        {label}
      </Text>
      <View style={[styles.inputBox, { borderColor: theme.line, backgroundColor: theme.white }]}>
        {icon}
        <TextField
          inBox
          accessibilityLabel={label}
          value={value}
          onChangeText={onChangeText}
          placeholder={placeholder}
          placeholderTextColor={theme.meta}
          keyboardType={keyboardType}
          style={styles.flexInput}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  form: { gap: tokens.space[5] },
  brandRow: { flexDirection: 'row', alignItems: 'center', gap: tokens.space[2] },
  head: { gap: tokens.space[1] },
  fields: { gap: tokens.space[3] },
  group: { gap: 6 },
  inputBox: {
    minHeight: 46,
    borderRadius: tokens.radius.sm,
    borderWidth: 1,
    paddingHorizontal: tokens.space[3],
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
  },
  flexInput: { flex: 1, minWidth: 0, minHeight: 44 },
  signOut: {
    alignSelf: 'center',
    minHeight: 44,
    justifyContent: 'center',
    paddingHorizontal: tokens.space[3],
  },
});
