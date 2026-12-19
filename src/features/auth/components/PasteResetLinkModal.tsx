import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';

import { extractApiError } from '../../../services/http';
import { colors, fonts, shadow } from '../../../theme';
import { validatePasswordResetLink } from '../services/authService';
import { extractUidToken } from '../screens/VerifyEmailScreen';

type Props = {
  visible: boolean;
  onClose: () => void;
  onSuccess: (params: { uid: string; token: string }) => void;
};

/**
 * Modal letting users paste a password reset deep/web link directly (matching
 * VerifyEmailScreen's paste-link flow when email clients or terminals cannot open brb:// links).
 */
export function PasteResetLinkModal({ visible, onClose, onSuccess }: Props) {
  const [linkInput, setLinkInput] = useState('');
  const [linkError, setLinkError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleClose = () => {
    if (submitting) return;
    setLinkInput('');
    setLinkError('');
    onClose();
  };

  const handleSubmitLink = async () => {
    if (submitting) return;

    const parsed = extractUidToken(linkInput);
    if (!parsed.uid || !parsed.token) {
      setLinkError(
        "Couldn't find uid and token in that link. Paste the full link from the password reset email.",
      );
      return;
    }

    setSubmitting(true);
    setLinkError('');
    try {
      await validatePasswordResetLink(parsed.uid, parsed.token);
      setLinkInput('');
      setLinkError('');
      onClose();
      onSuccess({ uid: parsed.uid, token: parsed.token });
    } catch (err) {
      setLinkError(extractApiError(err));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        style={styles.modalOverlay}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.modalCard}>
          <Text style={styles.modalTitle}>Paste your reset link</Text>

          <Text style={styles.modalHint}>
            Copy the full link from the password reset email (or backend logs
            when testing) and paste it below.
          </Text>

          <TextInput
            style={styles.linkInput}
            value={linkInput}
            onChangeText={(value) => {
              setLinkInput(value);
              if (linkError) setLinkError('');
            }}
            placeholder="brb://auth/reset-password?uid=…&token=…"
            placeholderTextColor={colors.textMuted}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="url"
            multiline
            editable={!submitting}
            accessibilityLabel="Password reset URL"
          />

          {linkError ? (
            <Text style={styles.linkErrorText}>{linkError}</Text>
          ) : null}

          <Pressable
            style={({ pressed }) => [
              styles.submitLinkButton,
              pressed && !submitting && styles.pressed,
              submitting && styles.disabled,
            ]}
            onPress={handleSubmitLink}
            disabled={submitting}
          >
            {submitting ? (
              <ActivityIndicator size="small" color={colors.white} />
            ) : (
              <Text style={styles.submitLinkText}>Continue</Text>
            )}
          </Pressable>

          <Pressable
            style={({ pressed }) => [
              styles.cancelButton,
              pressed && !submitting && styles.pressed,
            ]}
            onPress={handleClose}
            disabled={submitting}
          >
            <Text style={styles.cancelButtonText}>Cancel</Text>
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  modalOverlay: {
    flex: 1,
    justifyContent: 'center',
    paddingHorizontal: 24,
    backgroundColor: colors.overlay,
  },

  modalCard: {
    width: '100%',
    maxWidth: 360,
    alignSelf: 'center',
    backgroundColor: colors.white,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: colors.border,
    padding: 20,
    ...shadow.card,
  },

  modalTitle: {
    color: colors.text,
    fontFamily: fonts.heading,
    fontSize: 17,
    fontWeight: '700',
    marginBottom: 6,
  },

  modalHint: {
    color: colors.textSecondary,
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 17,
    marginBottom: 12,
  },

  linkInput: {
    minHeight: 74,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 8,
    backgroundColor: colors.bg,
    padding: 12,
    color: colors.text,
    fontFamily: fonts.body,
    fontSize: 13,
    textAlignVertical: 'top',
    marginBottom: 12,
  },

  linkErrorText: {
    color: colors.error,
    fontFamily: fonts.medium,
    fontSize: 11,
    lineHeight: 16,
    marginBottom: 10,
  },

  submitLinkButton: {
    width: '100%',
    height: 44,
    borderRadius: 8,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
  },

  submitLinkText: {
    color: colors.white,
    fontFamily: fonts.bold,
    fontSize: 14,
    fontWeight: '700',
  },

  cancelButton: {
    width: '100%',
    height: 44,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },

  cancelButtonText: {
    color: colors.textSecondary,
    fontFamily: fonts.semiBold,
    fontSize: 14,
    fontWeight: '600',
  },

  disabled: {
    opacity: 0.7,
  },

  pressed: {
    opacity: 0.75,
  },
});
