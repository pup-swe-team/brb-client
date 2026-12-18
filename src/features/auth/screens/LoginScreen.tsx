import React, { useState } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import {
  Input,
  ScreenContainer,
} from '../../../shared/components';

import { colors, fonts } from '../../../theme';
import {
  UnverifiedEmailError,
  extractApiError,
  getApiErrorCode,
  login,
} from '../services/authService';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Backend `detail` text can be generic (e.g. "No active account found..."),
// so the common failure gets an explicit message.
function loginErrorMessage(err: unknown): string {
  if (getApiErrorCode(err) === 'invalid_credentials') {
    return 'Incorrect email or password. Please try again.';
  }
  return extractApiError(err);
}

export default function LoginScreen({
  navigation,
  route,
}: any) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [emailError, setEmailError] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [sessionNoticeDismissed, setSessionNoticeDismissed] = useState(false);
  const sessionExpired = Boolean(route?.params?.sessionExpired) && !sessionNoticeDismissed;

  function clearErrors() {
    setEmailError('');
    setPasswordError('');
    setError('');
  }

  async function handleLogin() {
    clearErrors();
    setSessionNoticeDismissed(true);
    if (loading) return;

    const trimmedEmail = email.trim();
    let invalid = false;

    if (!trimmedEmail) {
      setEmailError('Please enter your email address.');
      invalid = true;
    } else if (!EMAIL_PATTERN.test(trimmedEmail)) {
      setEmailError('Please enter a valid email address.');
      invalid = true;
    }

    if (!password) {
      setPasswordError('Please enter your password.');
      invalid = true;
    }

    if (invalid) return;

    setLoading(true);
    try {
      await login(trimmedEmail, password);
      // Reset so Back from the app can't return to the login screen.
      navigation.reset({ index: 0, routes: [{ name: 'Tabs' }] });
    } catch (err) {
      // Unverified accounts go back to the verification prompt, not into the app.
      if (err instanceof UnverifiedEmailError) {
        navigation.navigate('VerifyEmail', { email: err.email });
        return;
      }
      if (getApiErrorCode(err) === 'unverified_email') {
        navigation.navigate('VerifyEmail', { email: trimmedEmail });
        return;
      }
      setError(loginErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }

  return (
    <ScreenContainer auth>
      <View style={styles.container}>

        {/* BRB LOGO */}
        <Image
          source={require('../../../../assets/Logo.png')}
          style={styles.logo}
          resizeMode="contain"
        />

        {/* HEADER */}
        <Text style={styles.title}>
          Welcome back!
        </Text>

        <Text style={styles.subtitle}>
          Log in to keep borrowing and lending.
        </Text>

        {/* SESSION EXPIRED NOTICE */}
        {sessionExpired ? (
          <View style={styles.sessionNotice}>
            <Text style={styles.sessionNoticeText}>
              Your session has expired. Please log in again.
            </Text>
          </View>
        ) : null}

        {/* EMAIL */}
        <View style={styles.emailSection}>
          <Input
            label="Email"
            required
            value={email}
            error={emailError}
            onChangeText={(value) => {
              setEmail(value);
              clearErrors();
            }}
            placeholder="Email"
            keyboardType="email-address"
            autoCapitalize="none"
            autoCorrect={false}
          />
        </View>

        {/* PASSWORD */}
        <View style={styles.passwordSection}>
          <Input
            label="Password"
            required
            value={password}
            error={passwordError}
            onChangeText={(value) => {
              setPassword(value);
              clearErrors();
            }}
            placeholder="Password"
            password
          />
        </View>

        {/* ERROR */}
        {error ? (
          <View style={styles.errorBox}>
            <Text style={styles.errorIcon}>⚠</Text>

            <Text style={styles.errorText}>
              {error}
            </Text>
          </View>
        ) : null}

        {/* FORGOT PASSWORD */}
        <Pressable
          style={styles.forgotButton}
          onPress={() =>
            navigation.navigate('ForgotPassword')
          }
        >
          <Text style={styles.forgotText}>
            Forgot Password?
          </Text>
        </Pressable>

        {/* LOGIN */}
        <Pressable
          onPress={handleLogin}
          disabled={loading}
          style={({ pressed }) => [
            styles.loginButton,
            (pressed || loading) && styles.buttonPressed,
          ]}
        >
          <Text style={styles.loginButtonText}>
            {loading ? 'Logging in…' : 'Login'}
          </Text>
        </Pressable>

        {/* DIVIDER */}
        <View style={styles.dividerContainer}>
          <View style={styles.divider} />

          <Text style={styles.orText}>
            or
          </Text>

          <View style={styles.divider} />
        </View>

        {/* SIGN UP */}
        <View style={styles.signupRow}>
          <Text style={styles.signupText}>
            Don&apos;t have an account?{' '}
          </Text>

          <Pressable
            onPress={() =>
              navigation.navigate('Register')
            }
          >
            <Text style={styles.signupLink}>
              Sign up
            </Text>
          </Pressable>
        </View>

      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 30,
  },

  /* LOGO */
  logo: {
    width: 52,
    height: 52,
    marginBottom: 17,
  },

  /* HEADER */
  title: {
    color: colors.text,
    fontSize: 24,
    lineHeight: 30,
    fontWeight: '700',
    fontFamily: fonts.heading,
    marginBottom: 3,
  },

  subtitle: {
    color: colors.textSecondary,
    fontSize: 13,
    lineHeight: 18,
    fontFamily: fonts.regular,
    marginBottom: 19,
  },

  /* EMAIL */
  emailSection: {
    marginBottom: 14,
  },

  /* PASSWORD */
  passwordSection: {
    marginBottom: 17,
  },

  /* SESSION EXPIRED NOTICE */
  sessionNotice: {
    width: '100%',
    borderWidth: 1,
    borderColor: colors.warning,
    borderRadius: 9,
    backgroundColor: colors.warningSoft,
    paddingHorizontal: 13,
    paddingVertical: 10,
    marginBottom: 14,
  },

  sessionNoticeText: {
    color: colors.warning,
    fontSize: 12,
    lineHeight: 17,
    fontFamily: fonts.medium,
  },

  /* ERROR */
  errorBox: {
    width: '100%',
    minHeight: 60,
    borderWidth: 1,
    borderColor: colors.error,
    borderRadius: 9,
    backgroundColor: colors.bg,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 13,
    paddingVertical: 9,
    marginBottom: 17,
  },

  errorIcon: {
    color: colors.error,
    fontSize: 19,
    marginRight: 10,
  },

  errorText: {
    flex: 1,
    color: colors.error,
    fontSize: 11,
    lineHeight: 16,
  },

  /* FORGOT PASSWORD */
  forgotButton: {
    alignSelf: 'flex-end',
    marginBottom: 20,
  },

  forgotText: {
    color: colors.link,
    fontSize: 12,
    fontFamily: fonts.medium,
    textDecorationLine: 'underline',
  },

  /* LOGIN BUTTON */
  loginButton: {
    width: '100%',
    height: 46,
    borderRadius: 7,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 5,
  },

  loginButtonText: {
    color: colors.white,
    fontSize: 13,
    fontWeight: '700',
    fontFamily: fonts.bold,
    textAlign: 'center',
  },

  buttonPressed: {
    opacity: 0.8,
  },

  /* DIVIDER */
  dividerContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    marginTop: 22,
    marginBottom: 21,
  },

  divider: {
    flex: 1,
    height: 1,
    backgroundColor: colors.border,
  },

  orText: {
    color: colors.textMuted,
    fontSize: 11,
    marginHorizontal: 14,
  },

  /* SIGN UP */
  signupRow: {
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
  },

  signupText: {
    color: colors.textSecondary,
    fontSize: 11,
  },

  signupLink: {
    color: colors.link,
    fontSize: 11,
    textDecorationLine: 'underline',
  },
});