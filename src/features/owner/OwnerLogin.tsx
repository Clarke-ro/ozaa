import { makeStyles } from '@/ui/makeStyles';
import { useState } from 'react';
import { Keyboard, Platform, Pressable, useColorScheme, View } from 'react-native';
import { Mail, Phone } from 'lucide-react-native';
import { TextField } from '@/ui/TextField';
import { useFocusRing } from '@/ui/useFocusRing';
import { useRouter } from 'expo-router';
import { useTranslation } from 'react-i18next';
import { api, ownerAuth, setAccessToken } from '@/lib/api';
import { ApiError } from '@/lib/api/errors';
import type { PendingInvite, StaffUser } from '@/lib/api/types';
import { DEMO } from '@/lib/demo';
import { parseGhanaPhone } from '@/lib/phone';
import { useOwnerSession } from '@/features/session';
import { tokens } from '@/theme/tokens';
import { Button } from '@/ui/Button';
import { Text } from '@/ui/Text';
import { cravinsDarkTheme, cravinsTheme, ThemeProvider, useTheme } from '@/ui/theme';
import { CravinsMark } from './kit';
import { AuthSplitLayout } from './AuthSplitLayout';
import { LoginInvites } from './LoginInvites';
import { OnboardingForm } from './OnboardingForm';
import { SampleLogins, SAMPLES } from './SampleLogins';
import { loginError, type LoginStep } from './loginError';

// Demo builds only: sample staff from the mock, typed the way a Ghanaian number is (024…).

// Real builds sign in by email code for now (src/lib/auth/clerkOwnerAuth.ts); the demo by phone.
const byEmail = ownerAuth.identifier === 'email';
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/** What sendCode gets: a +233 number, or a lower-case email. Null while it isn't valid yet. */
function signInAddress(typed: string): string | null {
  if (!byEmail) return parseGhanaPhone(typed)?.phone ?? null;
  const email = typed.trim().toLowerCase();
  return EMAIL.test(email) ? email : null;
}

/** The sign-in page always uses Cravins colours (never a venue accent), inheriting Light/Dark mode. */
export function OwnerLogin() {
  const scheme = useColorScheme();
  return (
    <ThemeProvider theme={scheme === 'dark' ? cravinsDarkTheme : cravinsTheme}>
      <LoginForm />
    </ThemeProvider>
  );
}

// Its own component so useTheme and useStyles run inside the provider above. Called outside it,
// they read the outer theme, and in dark mode the text took dark colours on a light card.
function LoginForm() {
  const theme = useTheme();
  const phoneFocus = useFocusRing();
  const styles = useStyles();
  const { t } = useTranslation();
  const router = useRouter();
  const saveOwner = useOwnerSession((state) => state.saveOwner);
  const [phone, setPhone] = useState(DEMO ? (SAMPLES[0]?.local ?? '') : '');
  const [code, setCode] = useState('');
  const [sent, setSent] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<{ message: string; ref: string } | null>(null);
  // Holds the verified Clerk token when a brand-new user signs in and needs to create their venue.
  const [onboardingToken, setOnboardingToken] = useState<string | null>(null);
  // Someone on no team yet but with invites to answer: their token and the open invites.
  const [invites, setInvites] = useState<{ token: string; list: PendingInvite[] } | null>(null);

  const dismissKeyboard = () => {
    Keyboard.dismiss();
    if (Platform.OS === 'web' && typeof document !== 'undefined') {
      (document.activeElement as HTMLElement)?.blur?.();
    }
  };

  const handleOnboardingCreated = (me: StaffUser) => {
    const venue = me.venues[0];
    if (!onboardingToken || !venue) return;
    saveOwner({
      accessToken: onboardingToken,
      venueId: venue.venueId,
      role: venue.role,
      firstName: me.firstName,
    });
    setOnboardingToken(null);
    router.replace('/owner/setup');
  };

  const handleSubmit = () => {
    dismissKeyboard();
    const address = signInAddress(phone);
    if (!address) return;
    setError(null);
    setLoading(true);

    if (!sent) {
      void ownerAuth
        .sendCode(address)
        .then(() => {
          setSent(true);
          setLoading(false);
        })
        .catch((caught: unknown) => {
          setError(loginError(caught, 'send'));
          setLoading(false);
        });
      return;
    }

    // Clerk checks the code; then the server says which venues this person works at.
    let step: LoginStep = 'code';
    let verifiedToken: string | null = null;
    void (async () => {
      await ownerAuth.verifyCode(code);
      step = 'token';
      const accessToken = await ownerAuth.getToken();
      if (!accessToken) throw new Error('no token');
      verifiedToken = accessToken;
      setAccessToken(accessToken);
      step = 'me';
      const me = await api.getMe();
      const venue = me.venues[0];
      if (!venue && me.pendingInvites?.length) {
        setInvites({ token: accessToken, list: me.pendingInvites });
        setLoading(false);
        return;
      }
      if (!venue) throw new ApiError(403, 'not_staff', 'No venue');
      saveOwner({ accessToken, venueId: venue.venueId, role: venue.role, firstName: me.firstName });
      setLoading(false);
      router.replace(venue.role === 'kitchen' ? '/owner/kitchen' : '/owner');
    })().catch((caught: unknown) => {
      // Brand-new owner verified by Clerk: keep their token and open self-serve venue creation.
      if (
        step === 'me' &&
        verifiedToken &&
        caught instanceof ApiError &&
        caught.code === 'not_staff'
      ) {
        setOnboardingToken(verifiedToken);
        setLoading(false);
        setError(null);
        return;
      }
      setError(loginError(caught, step));
      setLoading(false);
      // Clerk already took the code, so that code can't be used again. Sign out of Clerk and go
      // back to the email, so the next try starts clean instead of failing on the old session.
      if (step !== 'code') {
        setSent(false);
        setCode('');
        void ownerAuth.signOut().catch(() => undefined);
      }
    });
  };

  if (onboardingToken) {
    return <OnboardingForm onCreated={handleOnboardingCreated} />;
  }

  if (invites) {
    return (
      <LoginInvites
        invites={invites.list}
        onJoined={(me, invite) => {
          const venue = me.venues.find((v) => v.venueId === invite.venueId) ?? me.venues[0];
          if (!venue) return;
          saveOwner({
            accessToken: invites.token,
            venueId: venue.venueId,
            role: venue.role,
            firstName: me.firstName,
          });
          setInvites(null);
          router.replace(venue.role === 'kitchen' ? '/owner/kitchen' : '/owner');
        }}
        onDeclined={(invite) => {
          const rest = invites.list.filter((item) => item.id !== invite.id);
          if (rest.length > 0) return setInvites({ ...invites, list: rest });
          // Nothing left to join: they can set up their own restaurant, like any new owner.
          setInvites(null);
          setOnboardingToken(invites.token);
        }}
      />
    );
  }

  return (
    <AuthSplitLayout>
      {/* Tapping beside the fields closes the phone keyboard. Not on the web: there a tap on
          a field also counted as a tap here, and closing the keyboard took focus straight
          back off the field, so nothing could be typed. Browsers close it on their own. */}
      <Pressable
        style={styles.form}
        onPress={Platform.OS === 'web' ? undefined : dismissKeyboard}
        accessible={false}
        focusable={false}
      >
        {/* Cravins brand lockup */}
        <View style={styles.brandRow}>
          <CravinsMark size={38} />
          <Text variant="title">{t('owner.loginBrand')}</Text>
        </View>

        <View style={styles.head}>
          <Text variant="display-m" style={styles.title}>
            {t('owner.login')}
          </Text>
          <Text variant="body" style={styles.subtitle}>
            {sent ? t(byEmail ? 'owner.codeLeadEmail' : 'owner.codeLead') : t('owner.loginLead')}
          </Text>
        </View>

        {/* Email or phone input */}
        <View style={styles.formGroup}>
          <Text variant="caption" style={styles.inputLabel}>
            {t(byEmail ? 'owner.email' : 'owner.phone')}
          </Text>
          <View style={[styles.phoneInputWrapper, phoneFocus.ring]}>
            {byEmail ? (
              <View style={styles.leadingIcon}>
                <Mail size={17} color={theme.meta} strokeWidth={2} />
              </View>
            ) : (
              <View style={styles.phonePrefixBadge}>
                <Phone size={15} color={theme.meta} strokeWidth={2} />
                <Text variant="body-strong" style={styles.prefixText}>
                  +233
                </Text>
              </View>
            )}
            <TextField
              inBox
              {...phoneFocus.focusProps}
              accessibilityLabel={t(byEmail ? 'owner.email' : 'owner.phone')}
              value={phone}
              onChangeText={setPhone}
              placeholder={byEmail ? 'you@example.com' : '024 123 4567'}
              placeholderTextColor={theme.meta}
              keyboardType={byEmail ? 'email-address' : 'phone-pad'}
              inputMode={byEmail ? 'email' : 'tel'}
              autoCapitalize="none"
              autoCorrect={false}
              spellCheck={false}
              autoComplete={byEmail ? 'email' : 'tel'}
              textContentType={byEmail ? 'emailAddress' : 'telephoneNumber'}
              returnKeyType={sent ? 'done' : 'next'}
              onSubmitEditing={() => {
                if (!sent) handleSubmit();
                else dismissKeyboard();
              }}
              editable={!sent}
              style={styles.phoneInput}
            />
          </View>
        </View>

        {/* OTP Code input */}
        {sent ? (
          <View style={styles.formGroup}>
            <View style={styles.codeHeaderRow}>
              <Text variant="caption" style={styles.inputLabel}>
                {t('owner.code')}
              </Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={t(byEmail ? 'owner.changeEmail' : 'owner.changeNumber')}
                onPress={() => {
                  setSent(false);
                  setCode('');
                  setError(null);
                }}
              >
                <Text variant="caption" style={{ color: theme.ink, fontWeight: '600' }}>
                  {t(byEmail ? 'owner.changeEmail' : 'owner.changeNumber')}
                </Text>
              </Pressable>
            </View>
            <TextField
              accessibilityLabel={t('owner.code')}
              value={code}
              onChangeText={setCode}
              placeholder="123456"
              placeholderTextColor={theme.meta}
              keyboardType="number-pad"
              inputMode="numeric"
              maxLength={6}
              returnKeyType="done"
              onSubmitEditing={handleSubmit}
              autoFocus
              style={styles.codeInput}
            />
          </View>
        ) : null}

        {error ? (
          <View style={styles.errorBox} accessibilityLiveRegion="polite">
            <Text variant="caption" style={{ color: theme.error, fontWeight: '600' }}>
              {t(error.message)}
            </Text>
            <Text variant="caption" style={{ color: theme.muted }}>
              {t('owner.err.ref', { ref: error.ref })}
            </Text>
          </View>
        ) : null}

        {/* Submit button */}
        <Button
          label={sent ? t('owner.enter') : t('owner.send')}
          onPress={handleSubmit}
          loading={loading}
          disabled={!phone.trim() || (sent && !code.trim())}
        />

        {/* Sample logins: demo builds only, the accounts exist only in the mock. */}
        {!sent && DEMO ? (
          <SampleLogins
            phone={phone}
            onPick={(local) => {
              dismissKeyboard();
              setPhone(local);
            }}
          />
        ) : null}
      </Pressable>
    </AuthSplitLayout>
  );
}

const useStyles = makeStyles((theme) => ({
  form: {
    width: '100%',
    gap: tokens.space[4],
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: tokens.space[2],
  },
  head: {
    gap: 6,
  },
  title: {
    fontSize: 28,
    fontWeight: '800',
  },
  subtitle: {
    color: theme.muted,
    lineHeight: 21,
  },
  formGroup: {
    gap: 6,
  },
  inputLabel: {
    fontWeight: '600',
    color: theme.muted,
  },
  phoneInputWrapper: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: tokens.owner.controls.radius,
    backgroundColor: theme.surface,
    overflow: 'hidden',
    height: tokens.owner.controls.height,
  },
  leadingIcon: {
    paddingLeft: tokens.space[3],
    justifyContent: 'center',
  },
  phonePrefixBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: theme.wash,
    paddingHorizontal: tokens.space[3],
    height: '100%',
    justifyContent: 'center',
    borderRightWidth: 1,
    borderRightColor: theme.line,
  },
  prefixText: {
    fontSize: 13,
  },
  phoneInput: {
    flex: 1,
    height: '100%',
    minHeight: 44,
    paddingHorizontal: tokens.space[3],
    fontSize: 15,
    color: theme.text,
  },
  codeHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  codeInput: {
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: tokens.owner.controls.radius,
    backgroundColor: theme.surface,
    height: tokens.owner.controls.height,
    paddingHorizontal: tokens.space[3],
    fontSize: 20,
    letterSpacing: 4,
    fontWeight: '700',
    textAlign: 'center',
    color: theme.text,
  },
  errorBox: {
    backgroundColor: theme.errorTint,
    padding: tokens.space[2],
    borderRadius: tokens.radius.sm,
    borderWidth: 1,
    borderColor: theme.errorTint,
  },
}));
