import { StyleSheet, View } from 'react-native';
import { useTranslation } from 'react-i18next';
import {
  Building2,
  FileText,
  Globe,
  MapPin,
  Navigation,
  Phone,
  Store,
  User,
} from 'lucide-react-native';
import { tokens } from '@/theme/tokens';
import { Chip } from '@/ui/Chip';
import { Text } from '@/ui/Text';
import { TextField } from '@/ui/TextField';
import { useTheme } from '@/ui/theme';
import { Field } from './kit';
import { slugifyVenueName } from './onboarding';
import { MENU_TAG_OPTIONS, type OnboardingDraft } from './onboardingDraft';
import { VENUE_KINDS } from './screens/setup/venueKinds';

type Props = {
  taskId: 'profile' | 'location';
  subStep: number;
  draft: OnboardingDraft;
  onPatch: (patch: Partial<OnboardingDraft>) => void;
};

/**
 * Unclustered multi-step modal bodies for Checklist 1 (Restaurant profile: 4 sub-steps)
 * and Checklist 3 (Location & menu link: 2 sub-steps).
 */
export function OnboardingProfileSteps({ taskId, subStep, draft, onPatch }: Props) {
  const theme = useTheme();
  const { t } = useTranslation();

  if (taskId === 'profile' && subStep === 0) {
    return (
      <View style={styles.stack}>
        <Field
          label={t('ownerOnboarding.venueName')}
          icon={Store}
          value={draft.venueName}
          onChangeText={(next) =>
            onPatch({
              venueName: next,
              ...(draft.slugTouched ? {} : { slug: slugifyVenueName(next) }),
              ...(draft.businessTouched ? {} : { businessName: next }),
            })
          }
          placeholder="Osu Grill House"
        />
        <Field
          label={t('ownerOnboarding.firstName')}
          icon={User}
          value={draft.firstName}
          onChangeText={(firstName) => onPatch({ firstName })}
          placeholder="Kwame"
        />
        <Field
          label={t('ownerOnboarding.businessName')}
          icon={Building2}
          value={draft.businessName}
          onChangeText={(businessName) => onPatch({ businessName, businessTouched: true })}
          placeholder="Osu Grill Group"
        />
      </View>
    );
  }

  if (taskId === 'profile' && subStep === 1) {
    return (
      <View style={styles.stack}>
        <Field
          label={t('ownerOnboarding.description')}
          icon={FileText}
          value={draft.description}
          onChangeText={(description) => onPatch({ description })}
          placeholder={t('ownerOnboarding.descriptionHint')}
          multiline
        />
        <View style={styles.group}>
          <Text variant="body-strong" style={[styles.label, { color: theme.muted }]}>
            {t('ownerOnboarding.phone')}
          </Text>
          <View style={styles.phoneRow}>
            <View style={[styles.prefix, { borderColor: theme.line, backgroundColor: theme.wash }]}>
              <Phone size={15} color={theme.meta} strokeWidth={2} />
              <Text
                style={[styles.prefixText, { color: theme.muted, fontFamily: theme.fonts.strong }]}
              >
                GH +233
              </Text>
            </View>
            <View
              style={[
                styles.inputBox,
                styles.flex,
                { borderColor: theme.line, backgroundColor: theme.surface },
              ]}
            >
              <TextField
                inBox
                accessibilityLabel={t('ownerOnboarding.phone')}
                value={draft.phone}
                onChangeText={(phone) => onPatch({ phone })}
                placeholder="024 123 4567"
                placeholderTextColor={theme.meta}
                keyboardType="phone-pad"
                style={[styles.innerInput, { color: theme.text, fontFamily: theme.fonts.regular }]}
              />
            </View>
          </View>
        </View>
      </View>
    );
  }

  if (taskId === 'profile' && subStep === 2) {
    return (
      <View style={styles.chipGrid}>
        {VENUE_KINDS.map((kind) => (
          <View key={kind} style={styles.half}>
            <Chip
              label={t(`ownerBusiness.categories.${kind}`)}
              variant="filter"
              size="md"
              selected={draft.category === kind}
              accessibilityRole="radio"
              aria-checked={draft.category === kind}
              onPress={() => onPatch({ category: kind })}
              style={styles.fullChip}
            />
          </View>
        ))}
      </View>
    );
  }

  if (taskId === 'profile' && subStep === 3) {
    return (
      <View style={styles.chipWrap}>
        {MENU_TAG_OPTIONS.map((tag) => {
          const on = draft.cuisines.includes(tag);
          return (
            <Chip
              key={tag}
              label={tag}
              variant="filter"
              size="sm"
              selected={on}
              removable={on}
              accessibilityRole="checkbox"
              aria-checked={on}
              onPress={() =>
                onPatch({
                  cuisines: on ? draft.cuisines.filter((x) => x !== tag) : [...draft.cuisines, tag],
                })
              }
            />
          );
        })}
      </View>
    );
  }

  if (taskId === 'location' && subStep === 0) {
    return (
      <View style={styles.stack}>
        <Field
          label={t('ownerOnboarding.area')}
          icon={MapPin}
          value={draft.area}
          onChangeText={(area) => onPatch({ area })}
          placeholder="Osu, Accra"
        />
        <Field
          label={t('ownerOnboarding.street')}
          icon={Navigation}
          value={draft.street}
          onChangeText={(street) => onPatch({ street })}
          placeholder={t('ownerOnboarding.streetHint')}
        />
      </View>
    );
  }

  // location, subStep === 1
  return (
    <View style={styles.group}>
      <Text variant="body-strong" style={[styles.label, { color: theme.muted }]}>
        {t('ownerOnboarding.menuLink')}
      </Text>
      <View style={[styles.inputBox, { borderColor: theme.line, backgroundColor: theme.surface }]}>
        <Globe size={17} color={theme.meta} strokeWidth={2} />
        <Text style={[styles.slugPrefix, { color: theme.meta }]}>cravins.app/</Text>
        <TextField
          inBox
          accessibilityLabel={t('ownerOnboarding.menuLink')}
          value={draft.slug}
          onChangeText={(text) =>
            onPatch({
              slugTouched: true,
              slug: text.toLowerCase().replace(/[^a-z0-9-]/g, ''),
            })
          }
          placeholder="osu-grill-house"
          placeholderTextColor={theme.meta}
          autoCapitalize="none"
          autoCorrect={false}
          style={[styles.innerInput, { color: theme.text, fontFamily: theme.fonts.strong }]}
        />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  stack: { gap: tokens.space[4] },
  group: { gap: tokens.space[2] },
  label: { fontSize: 14, lineHeight: 20 },
  phoneRow: { flexDirection: 'row', gap: tokens.space[2] },
  prefix: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    minHeight: tokens.owner.controls.height,
    paddingHorizontal: tokens.space[3],
    borderRadius: tokens.owner.controls.radius,
    borderWidth: 1,
  },
  prefixText: { fontSize: 13.5 },
  inputBox: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
    minHeight: tokens.owner.controls.height,
    paddingHorizontal: tokens.space[3],
    borderRadius: tokens.owner.controls.radius,
    borderWidth: 1,
  },
  flex: { flex: 1 },
  slugPrefix: { fontSize: 15 },
  innerInput: { flex: 1, minWidth: 0, minHeight: 44, fontSize: 15 },
  chipGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] },
  half: { width: '48%', flexGrow: 1 },
  fullChip: { width: '100%' },
  chipWrap: { flexDirection: 'row', flexWrap: 'wrap', gap: tokens.space[2] },
});
