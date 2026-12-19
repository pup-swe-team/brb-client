import React, { useEffect, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { isAxiosError } from 'axios';
import { Button, Input, ScreenContainer } from '../../../shared/components';
import { colors, fonts, spacing } from '../../../theme';
import {
  confirmPasswordReset,
  extractApiError,
  validatePasswordResetLink,
} from '../services/authService';

type Errors = { password?: string; confirm?: string; submit?: string };

function passwordProblem(p: string): string | undefined {
  if (p.length < 8) return 'Use at least 8 characters.';
  if (!/[A-Z]/.test(p)) return 'Add an uppercase letter.';
  if (!/[a-z]/.test(p)) return 'Add a lowercase letter.';
  if (!/[^A-Za-z0-9]/.test(p)) return 'Add a special character.';
  return undefined;
}

const SIMILAR_PASSWORD_MSG = 'The password is too similar to the previous/current password.';
const SIMILAR_PATTERN = /similar|same as|previous|current|old password|reuse|recently used/i;

// Opened from the emailed link: brb://auth/reset-password?uid=...&token=...
export default function NewPasswordScreen({ navigation, route }: any) {
  const uid: string | undefined = route?.params?.uid;
  const token: string | undefined = route?.params?.token;
  const preValidated = Boolean(route?.params?.preValidated && uid && token);

  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [errors, setErrors] = useState<Errors>({});
  const [loading, setLoading] = useState(false);
  const [done, setDone] = useState(false);
  const [validating, setValidating] = useState(!preValidated && Boolean(uid && token));
  const [linkValid, setLinkValid] = useState(preValidated);
  const [linkCheckError, setLinkCheckError] = useState('');
  const [networkError, setNetworkError] = useState('');

  const applyValidationError = (err: unknown) => {
    if (isAxiosError(err) && !err.response) {
      setNetworkError(extractApiError(err));
    } else {
      setLinkValid(false);
      setNetworkError('');
      setLinkCheckError(extractApiError(err));
    }
  };

  useEffect(() => {
    if (preValidated || !uid || !token) return;
    let cancelled = false;
    validatePasswordResetLink(uid, token)
      .then(() => {
        if (!cancelled) {
          setLinkValid(true);
          setNetworkError('');
          setLinkCheckError('');
        }
      })
      .catch((err: unknown) => {
        if (!cancelled) applyValidationError(err);
      })
      .finally(() => {
        if (!cancelled) setValidating(false);
      });
    return () => {
      cancelled = true;
    };
  }, [preValidated, uid, token]);

  const retryCheck = () => {
    if (!uid || !token) return;
    setValidating(true);
    setNetworkError('');
    setLinkCheckError('');
    validatePasswordResetLink(uid, token)
      .then(() => {
        setLinkValid(true);
        setNetworkError('');
        setLinkCheckError('');
      })
      .catch(applyValidationError)
      .finally(() => setValidating(false));
  };

  const submit = async () => {
    if (!uid || !token || loading) return;
    const e: Errors = {};
    const problem = passwordProblem(password);
    if (problem) e.password = problem;
    if (confirm !== password) e.confirm = 'Passwords do not match.';
    setErrors(e);
    if (e.password || e.confirm) return;
    setLoading(true);
    try {
      await confirmPasswordReset(uid, token, password, confirm);
      setDone(true);
    } catch (err) {
      const data: any = isAxiosError(err) ? err.response?.data : null;
      const raw = data && typeof data === 'object' ? JSON.stringify(data) : '';
      if (SIMILAR_PATTERN.test(raw)) {
        setErrors({ password: SIMILAR_PASSWORD_MSG });
      } else {
        setErrors({ submit: extractApiError(err) });
      }
    } finally {
      setLoading(false);
    }
  };

  const invalid = !uid || !token || (!validating && !networkError && !linkValid);

  return (
    <ScreenContainer auth scroll keyboardAware>
      <View style={s.container}>
        <Pressable onPress={() => navigation.navigate('Login')} style={s.back} accessibilityRole="button" accessibilityLabel="Back to login">
          <Ionicons name="chevron-back" size={22} color={colors.textSecondary} />
        </Pressable>

        {done ? (
          <View style={s.center}>
            <Ionicons name="checkmark-circle" size={64} color={colors.success} />
            <Text style={s.title}>Password updated</Text>
            <Text style={s.desc}>You can now log in with your new password.</Text>
            <Button title="Back to Login" onPress={() => navigation.reset({ index: 0, routes: [{ name: 'Login' }] })} />
          </View>
        ) : validating ? (
          <View style={s.center}>
            <ActivityIndicator size="large" color={colors.primary} />
            <Text style={s.desc}>Checking reset link...</Text>
          </View>
        ) : networkError ? (
          <View style={s.center}>
            <Ionicons name="cloud-offline-outline" size={64} color={colors.warning} />
            <Text style={s.title}>Could not verify reset link</Text>
            <Text style={s.desc}>{networkError}</Text>
            <Button title="Try again" onPress={retryCheck} />
            <Button title="Back to Login" variant="secondary" onPress={() => navigation.navigate('Login')} />
          </View>
        ) : invalid ? (
          <View style={s.center}>
            <Ionicons name="alert-circle-outline" size={64} color={colors.error} />
            <Text style={s.title}>Reset link is invalid</Text>
            <Text style={s.desc}>
              {linkCheckError || 'This link is invalid, has expired, or has already been used. Request a new one.'}
            </Text>
            <Button title="Request a new link" onPress={() => navigation.navigate('ForgotPassword')} />
          </View>
        ) : (
          <View style={{ gap: spacing.lg }}>
            <Text style={s.title}>Create a new password</Text>
            <Text style={s.desc}>Use at least 8 characters with uppercase, lowercase and a special character.</Text>
            <Input
              label="New password"
              required
              password
              value={password}
              onChangeText={(value) => {
                setPassword(value);
                if (errors.password || errors.submit) {
                  setErrors((prev) => ({ ...prev, password: undefined, submit: undefined }));
                }
              }}
              error={errors.password}
            />
            <Input
              label="Confirm new password"
              required
              password
              value={confirm}
              onChangeText={(value) => {
                setConfirm(value);
                if (errors.confirm || errors.submit) {
                  setErrors((prev) => ({ ...prev, confirm: undefined, submit: undefined }));
                }
              }}
              error={errors.confirm}
            />
            {errors.submit ? <Text style={s.error}>{errors.submit}</Text> : null}
            <Button title="Reset password" onPress={submit} loading={loading} />
          </View>
        )}
      </View>
    </ScreenContainer>
  );
}

const s = StyleSheet.create({
  container: { flex: 1, paddingHorizontal: 22, paddingTop: 40, gap: spacing.xl },
  back: { width: 38, height: 38, borderWidth: 1, borderColor: colors.textSecondary, borderRadius: 19, alignItems: 'center', justifyContent: 'center' },
  center: { alignItems: 'center', gap: spacing.lg, paddingTop: spacing.xxl },
  title: { color: colors.textSecondary, fontFamily: fonts.heading, fontSize: 19, fontWeight: '700', textAlign: 'center' },
  desc: { color: colors.textSecondary, fontFamily: fonts.body, fontSize: 13, lineHeight: 18, textAlign: 'center' },
  error: { color: colors.error, fontFamily: fonts.body, fontSize: 12 },
});