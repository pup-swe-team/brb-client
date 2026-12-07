import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Modal,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import {
  Button,
  Card,
  CodeInput,
  ScreenContainer,
  TopBar,
} from '../../../shared/components';
import { colors, radius, shadow, spacing, text } from '../../../theme';
import type { Order } from '../../../shared/types';
import { getCurrentUser } from '../../auth/services/authService';
import {
  confirmHandover,
  generateHandoverCode,
  getOrGenerateHandoverCode,
  getOrder,
  OrderCodeError,
  resolveOrderRole,
} from '../services/ordersService';
import { formatLockoutTime, useCodeLockout } from '../hooks/useCodeLockout';

type Mode = 'show' | 'enter';

export default function HandoverCodeScreen({ navigation, route }: any) {
  const insets = useSafeAreaInsets();
  const { orderId, mode: routeMode = 'enter' } = (route?.params || {}) as {
    orderId: string;
    mode?: Mode;
  };
  const [resolvedMode, setResolvedMode] = useState<Mode | null>(null);
  const mode = resolvedMode ?? routeMode;

  const [order, setOrder] = useState<Order | null>(null);
  const [code, setCode] = useState('');
  const [enteredCode, setEnteredCode] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const [remaining, setRemaining] = useState(0);
  const [error, setError] = useState('');
  const [errorModal, setErrorModal] = useState<{ title: string; message: string } | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  // Lockout comes from the server (GET /codes/verify-handover/?order_id=) so it survives
  // leaving the screen, refreshing and restarting the app.
  const lockout = useCodeLockout('handover', orderId);
  const { locked, remaining: lockRemaining, refresh: refreshLockout } = lockout;
  const [completed, setCompleted] = useState(false);
  const [successVisible, setSuccessVisible] = useState(false);
  const redirectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const leaveScreen = useCallback(() => {
    if (redirectTimer.current) clearTimeout(redirectTimer.current);
    setSuccessVisible(false);
    navigation.goBack();
  }, [navigation]);

  useEffect(() => {
    return () => {
      if (redirectTimer.current) clearTimeout(redirectTimer.current);
    };
  }, []);

  const loadScreen = useCallback(async () => {
    setLoading(true);
    setError('');
    setCode('');
    setExpiresAt('');

    const fallbackRole = routeMode === 'show' ? 'Lender' : 'Borrower';

    try {
      const [currentOrder, currentUser] = await Promise.all([
        getOrder(orderId, fallbackRole),
        getCurrentUser().catch(() => null),
      ]);
      const actualRole = resolveOrderRole(currentOrder, currentUser, fallbackRole);
      const effectiveMode: Mode = actualRole === 'Lender' ? 'show' : 'enter';

      setResolvedMode(effectiveMode);
      setOrder(currentOrder);

      if (effectiveMode === 'show') {
        // Reuse the issued code and original backend expiry on focus/refresh.
        // A new code is generated only if no valid code is cached.
        const result = await getOrGenerateHandoverCode(orderId);
        setCode(result.code);
        setExpiresAt(result.expiresAt);
      } else {
        setEnteredCode('');
        await refreshLockout();
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to load the handover code.';
      setError(msg);
      setErrorModal({ title: 'Unable to Load Code', message: msg });
    } finally {
      setLoading(false);
    }
  }, [orderId, routeMode, refreshLockout]);

  useFocusEffect(
    useCallback(() => {
      void loadScreen();
      return () => {
        if (redirectTimer.current) clearTimeout(redirectTimer.current);
      };
    }, [loadScreen]),
  );

  useEffect(() => {
    if (!expiresAt) return;
    const updateCountdown = () => {
      const seconds = Math.max(0, Math.floor((new Date(expiresAt).getTime() - Date.now()) / 1000));
      setRemaining(seconds);
    };
    updateCountdown();
    const timer = setInterval(updateCountdown, 1000);
    return () => clearInterval(timer);
  }, [expiresAt]);

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    const secs = seconds % 60;
    return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
  };

  const requestNewCode = async () => {
    if (loading || submitting || completed) return;
    setLoading(true);
    setError('');
    try {
      const result = await generateHandoverCode(orderId);
      setCode(result.code);
      setExpiresAt(result.expiresAt);
      setEnteredCode('');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Unable to generate a new code.';
      setError(msg);
      setErrorModal({ title: 'Code Generation Failed', message: msg });
    } finally {
      setLoading(false);
    }
  };

  const handleConfirm = async () => {
    if (submitting || completed || locked) return;
    if (enteredCode.length !== 6) {
      const msg = 'Please enter all 6 digits.';
      setError(msg);
      setErrorModal({ title: 'Incomplete Code', message: msg });
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await confirmHandover(orderId, enteredCode);
      setCompleted(true);
      setSuccessVisible(true);
      // Show confirmation briefly, then return automatically. Done can return immediately.
      redirectTimer.current = setTimeout(leaveScreen, 1600);
    } catch (err) {
      if (err instanceof OrderCodeError && err.kind === 'expired') {
        const msg = 'This code has expired. Ask the lender for a new code.';
        setError(msg);
        setErrorModal({ title: 'Code Expired', message: msg });
      } else if (err instanceof OrderCodeError && err.kind === 'locked') {
        lockout.applyError(err);
        setEnteredCode('');
        setError('');
        setErrorModal({
          title: 'Code Entry Locked',
          message: 'Too many failed attempts. Please wait for the lockout timer to finish before trying again.',
        });
      } else if (err instanceof OrderCodeError && err.kind === 'used') {
        const msg = 'This code has already been used. Request a new code.';
        setError(msg);
        setErrorModal({ title: 'Code Already Used', message: msg });
      } else if (err instanceof OrderCodeError && err.kind === 'incorrect') {
        const left = lockout.registerIncorrect(err);
        if (left <= 0) {
          // The server locks on the 5th miss; read the exact lockout window from it.
          await lockout.refresh();
          setEnteredCode('');
          setError('');
          setErrorModal({
            title: 'Code Entry Locked',
            message: 'Too many failed attempts. Please wait for the lockout timer to finish before trying again.',
          });
        } else {
          const msg = `Incorrect code. ${left} attempt(s) remaining.`;
          setError(msg);
          setErrorModal({ title: 'Incorrect Code', message: msg });
        }
      } else {
        const msg = err instanceof Error ? err.message : 'Unable to confirm the handover. Please try again.';
        setError(msg);
        setErrorModal({ title: 'Verification Failed', message: msg });
      }
    } finally {
      setSubmitting(false);
    }
  };

  const formatDate = (date?: string) =>
    date ? new Date(`${date}T00:00:00`).toLocaleDateString() : '—';

  return (
    <View style={styles.root}>
      <TopBar title="Handover Code" onBack={leaveScreen} />

      <View style={styles.body}>
        <ScreenContainer scroll edges={[]}>
          {loading ? (
            <ActivityIndicator color={colors.primary} style={styles.loader} />
          ) : !order ? (
            <Text style={styles.errorText}>{error || 'Unable to load this order.'}</Text>
          ) : (
            <View style={styles.content}>
              <Text style={[text.h2, styles.heading]}>
                {mode === 'show' ? 'Show this code to the borrower' : 'Enter the handover code'}
              </Text>
              <Text
                style={[text.body, styles.subtitle]}
                numberOfLines={mode === 'show' ? 1 : undefined}
                adjustsFontSizeToFit={mode === 'show'}
                minimumFontScale={0.75}
              >
                {mode === 'show'
                  ? `The borrower enters it to confirm they received ${order.listingTitle}.`
                  : 'Ask the lender to show you the 6-digit handover code.'}
              </Text>

              {mode === 'show' ? (
                error && !code ? (
                  <Text style={[styles.errorText, { textAlign: 'center' }]}>{error}</Text>
                ) : (
                  <>
                    <View style={styles.codeRow}>
                      {code.split('').map((digit, index) => (
                        <View key={index} style={styles.codeCell}>
                          <Text style={styles.codeDigit}>{digit}</Text>
                        </View>
                      ))}
                    </View>
                    {code ? (
                      <View style={styles.expiry}>
                        <Text style={text.caption}>Expires in</Text>
                        <Text style={styles.timer}>{remaining > 0 ? formatTime(remaining) : '00:00:00'}</Text>
                      </View>
                    ) : null}
                    {error ? (
                      <Text style={[styles.errorText, { textAlign: 'center' }]}>{error}</Text>
                    ) : null}
                  </>
                )
              ) : locked ? (
                <View style={styles.lockedCard}>
                  <Text style={styles.lockedTitle}>Code Entry Locked</Text>
                  <Text style={styles.lockedMessage}>
                    Too many failed attempts. Please try again in {formatLockoutTime(lockRemaining)}.
                  </Text>
                  <Text style={styles.lockedTimer}>
                    {formatLockoutTime(lockRemaining)}
                  </Text>
                  <Text style={styles.lockedHint}>
                    You can try again when the countdown reaches zero.
                  </Text>
                </View>
              ) : (
                <CodeInput
                  value={enteredCode}
                  onChange={(value) => {
                    setEnteredCode(value.replace(/\D/g, '').slice(0, 6));
                    setError('');
                  }}
                  error={error}
                  disabled={submitting || completed}
                />
              )}

              <Card style={styles.details}>
                <View style={styles.detailRow}>
                  <Text style={text.caption}>Item</Text>
                  <Text style={styles.detailValue}>{order.listingTitle}</Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={text.caption}>{mode === 'show' ? 'Borrower' : 'Lender'}</Text>
                  <Text style={styles.detailValue}>
                    {(mode === 'show' ? order.borrowerName : order.lenderName) ||
                      order.counterpart ||
                      (mode === 'show' ? 'Borrower' : 'Lender')}
                  </Text>
                </View>
                <View style={styles.detailRow}>
                  <Text style={text.caption}>Pickup</Text>
                  <Text style={styles.detailValue}>
                    {order.pickupLocation || '—'} · {formatDate(order.startDate)}
                  </Text>
                </View>
              </Card>

              {mode === 'show' ? (
                <View style={styles.notice}>
                  <Text style={styles.noticeText}>
                    The code works once. Only share it when the borrower is with you.
                  </Text>
                </View>
              ) : null}
            </View>
          )}
        </ScreenContainer>
      </View>

      <SafeAreaView edges={['bottom']} style={styles.footerSafeArea}>
        <View
          style={[
            styles.footer,
            {
              paddingBottom:
                Platform.OS === 'android' && insets.bottom === 0
                  ? spacing.xl
                  : spacing.md,
            },
          ]}
        >
          {mode === 'show' ? (
            <>
              <Button
                title="Request New Code"
                variant="secondary"
                onPress={requestNewCode}
                disabled={loading || submitting || completed}
                loading={loading}
                compact
              />
              <Button title="Done" onPress={leaveScreen} variant="secondary" disabled={loading} compact />
            </>
          ) : order ? (
            <>
              <Button
                title="Confirm Pickup"
                onPress={handleConfirm}
                loading={submitting}
                disabled={loading || submitting || locked || completed || enteredCode.length !== 6}
                compact
              />
              <Button title="Done" onPress={leaveScreen} variant="secondary" disabled={submitting} compact />
            </>
          ) : (
            <Button title="Done" onPress={leaveScreen} variant="secondary" disabled={submitting} compact />
          )}
        </View>
      </SafeAreaView>

      <Modal transparent visible={successVisible} animationType="fade" onRequestClose={leaveScreen}>
        <View style={styles.modalBackdrop}>
          <View style={styles.successCard}>
            <Text style={styles.successTitle}>Pickup confirmed</Text>
            <Text style={styles.successMessage}>The order is now active.</Text>
            <Button title="Done" onPress={leaveScreen} />
          </View>
        </View>
      </Modal>

      <Modal
        transparent
        visible={errorModal !== null}
        animationType="fade"
        onRequestClose={() => setErrorModal(null)}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.errorCard}>
            <View style={styles.errorIconCircle}>
              <Ionicons name="alert-circle-outline" size={32} color={colors.error} />
            </View>
            <Text style={styles.successTitle}>{errorModal?.title || 'Error'}</Text>
            <Text style={styles.successMessage}>
              {errorModal?.message || 'Something went wrong. Please try again.'}
            </Text>
            <View style={styles.errorActionWrap}>
              <Button title="OK" onPress={() => setErrorModal(null)} compact />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  body: { flex: 1 },
  loader: { marginTop: spacing.xxxl },
  content: { gap: spacing.md, paddingBottom: spacing.xl },
  heading: { textAlign: 'center' },
  subtitle: { color: colors.textSecondary, textAlign: 'center' },
  codeRow: { flexDirection: 'row', justifyContent: 'center', gap: 6 },
  codeCell: {
    flex: 1, maxWidth: 48, height: 48, borderWidth: 1,
    borderColor: colors.borderStrong, borderRadius: 6,
    backgroundColor: colors.primarySoftPressed, alignItems: 'center', justifyContent: 'center',
  },
  codeDigit: { color: colors.primary, fontSize: 22, fontWeight: '700' },
  expiry: { alignItems: 'center', gap: 2 },
  timer: { color: colors.error, fontSize: 18, fontWeight: '700' },
  details: { gap: spacing.md },
  detailRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start', gap: spacing.sm },
  detailValue: { ...text.body, flexShrink: 1, textAlign: 'right', fontWeight: '600' },
  notice: { borderWidth: 1, borderColor: colors.info, borderRadius: 10, padding: spacing.md },
  noticeText: { ...text.caption, color: colors.info },
  errorText: { ...text.body, color: colors.error },
  lockedCard: {
    borderWidth: 1,
    borderColor: colors.error,
    borderRadius: 12,
    backgroundColor: colors.white,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.sm,
  },
  lockedTitle: {
    ...text.h2,
    color: colors.error,
    textAlign: 'center',
  },
  lockedMessage: {
    ...text.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  lockedTimer: {
    color: colors.error,
    fontSize: 30,
    fontWeight: '700',
    fontVariant: ['tabular-nums'],
  },
  lockedHint: {
    ...text.caption,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  footerSafeArea: {
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footer: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    gap: spacing.sm,
    backgroundColor: colors.white,
  },
  modalBackdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'center', alignItems: 'center', padding: spacing.lg },
  successCard: { width: '100%', maxWidth: 360, backgroundColor: colors.white, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, gap: spacing.md, ...shadow.card },
  errorCard: { width: '100%', maxWidth: 360, backgroundColor: colors.white, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, padding: spacing.lg, alignItems: 'center', gap: spacing.md, ...shadow.card },
  errorIconCircle: { width: 54, height: 54, borderRadius: radius.pill, backgroundColor: colors.primarySoftPressed, alignItems: 'center', justifyContent: 'center' },
  errorActionWrap: { width: '100%', marginTop: spacing.xs },
  successTitle: { ...text.h2, textAlign: 'center' },
  successMessage: { ...text.body, color: colors.textSecondary, textAlign: 'center' },
});
