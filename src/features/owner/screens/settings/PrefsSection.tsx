import { useTranslation } from 'react-i18next';
import { View } from 'react-native';
import { tokens } from '@/theme/tokens';
import { useOwnerPrefs } from '../../data/ownerPrefs';
import { Globe, SunMoon, Volume2 } from 'lucide-react-native';
import { languageByCode } from '@/features/venue';
import { LinkRow, Section, Segmented, Toggle } from '../../kit';
import { InlineRow } from './InlineRow';
import { useProfile } from './useProfile';

/**
 * Personal preferences card: language, appearance, and new-order sound.
 * Appearance and sound also live on this device so the app feels right before profile loads.
 */
export function PrefsSection({ onLanguage }: { onLanguage: () => void }) {
  const { t, i18n } = useTranslation();
  const { prefs, save } = useProfile();
  const appearance = useOwnerPrefs((state) => state.appearance);
  const setAppearance = useOwnerPrefs((state) => state.setAppearance);
  const chime = useOwnerPrefs((state) => state.chime);
  const setChime = useOwnerPrefs((state) => state.setChime);
  return (
    <View style={{ gap: tokens.space[4] }}>
      <Section title={t('ownerSettings.preferences')}>
        <LinkRow
          icon={Globe}
          label={t('ownerSettings.language')}
          value={languageByCode(i18n.language).label}
          onPress={onLanguage}
        />
        <InlineRow icon={SunMoon} label={t('ownerSettings.appearance')}>
          <Segmented
            label={t('ownerSettings.appearance')}
            value={appearance}
            onChange={(next) => {
              setAppearance(next);
              save.mutate({ prefs: { ...prefs, appearance: next } });
            }}
            options={(['light', 'dark', 'system'] as const).map((id) => ({
              id,
              label: t(`ownerSettings.look.${id}`),
            }))}
          />
        </InlineRow>
        <InlineRow icon={Volume2} label={t('ownerSettings.chime')}>
          <Toggle
            value={chime}
            label={t('ownerSettings.chime')}
            onChange={(on) => {
              setChime(on);
              save.mutate({ prefs: { ...prefs, soundForNewOrders: on } });
            }}
          />
        </InlineRow>
      </Section>
    </View>
  );
}
