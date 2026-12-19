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
import { PasteResetLinkModal } from '../components/PasteResetLinkModal';
import { extractApiError, requestPasswordReset } from '../services/authService';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function ForgotPasswordScreen({
  navigation,
}: any) {
  const [emailOrUsername, setEmailOrUsername] =
    useState('');

  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [pasteModalVisible, setPasteModalVisible] = useState(false);

  const handleSendEmail = async () => {
    if (loading) return;
    setError('');

    const email = emailOrUsername.trim();
    if (!email) {
      setError('Please enter your PUP Webmail.');
      return;
    }
    if (!EMAIL_PATTERN.test(email)) {
      setError('Please enter a valid email address.');
      return;
    }

    setLoading(true);
    try {
      await requestPasswordReset(email);
      navigation.navigate('PasswordResetSent', { email });
    } catch (err) {
      setError(extractApiError(err));
    } finally {
      setLoading(false);
    }
  };

  return (
    <ScreenContainer auth scroll keyboardAware>
      <View style={styles.container}>

        {/* HEADER */}
        <View style={styles.header}>

          <Pressable
            onPress={() => navigation.goBack()}
            style={styles.backButton}
          >
            <Text style={styles.backIcon}>
              ‹
            </Text>
          </Pressable>

          <Text style={styles.title}>
            Password Reset
          </Text>

          <View style={styles.headerSpacer} />

        </View>

        {/* PASSWORD RESET ICON */}
        <Image
          source={require('../../../../assets/password-reset.png')}
          style={styles.resetIcon}
          resizeMode="contain"
        />

        {/* DESCRIPTION */}
        <Text style={styles.description}>
          Enter your PUP Webmail that you used to
          {'\n'}
          register. We&apos;ll send you a link to reset your
          {'\n'}
          password.
        </Text>

        {/* EMAIL */}
        <View style={styles.emailSection}>

          <Text style={styles.label}>
            Email
          </Text>

          <Input
            placeholder="Enter your PUP Webmail"
            value={emailOrUsername}
            onChangeText={(v) => {
              setEmailOrUsername(v);
              setError('');
            }}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            error={error}
          />

        </View>

        {/* SEND EMAIL */}
        <Pressable
          onPress={handleSendEmail}
          disabled={loading}
          style={[styles.sendButton, loading && { opacity: 0.6 }]}
        >
          <Text style={styles.sendButtonText}>
            {loading ? 'Sending…' : 'Send Email'}
          </Text>
        </Pressable>

        {/* PASTE EXISTING RESET LINK */}
        <Pressable
          onPress={() => setPasteModalVisible(true)}
          style={({ pressed }) => [
            styles.pasteLinkButton,
            pressed && { opacity: 0.7 },
          ]}
        >
          <Text style={styles.pasteLinkText}>
            Already have a reset link? Paste it here
          </Text>
        </Pressable>

      </View>

      <PasteResetLinkModal
        visible={pasteModalVisible}
        onClose={() => setPasteModalVisible(false)}
        onSuccess={({ uid, token }) =>
          navigation.navigate('NewPassword', {
            uid,
            token,
            preValidated: true,
          })
        }
      />
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({

  container: {
    flex: 1,
    paddingHorizontal: 22,
    paddingTop: 85,
  },

  /* HEADER */

  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',

    // Header → Icon
    marginBottom: 68,
  },

  backButton: {
    width: 38,
    height: 38,
    borderWidth: 1,
    borderColor: colors.textSecondary,
    borderRadius: 19,
    alignItems: 'center',
    justifyContent: 'center',
  },

  backIcon: {
    fontSize: 32,
    lineHeight: 34,
    color: colors.textSecondary,
    fontWeight: '300',
    marginTop: -3,
  },

  title: {
    color: colors.textSecondary,
    fontFamily: fonts.heading,
    fontSize: 19,
    fontWeight: '700',
  },

  headerSpacer: {
    width: 38,
  },

  /* ICON */

  resetIcon: {
    width: 150,
    height: 150,
    alignSelf: 'center',

    // Icon → Description
    marginBottom: 38,
  },

  /* DESCRIPTION */

  description: {
    color: colors.textSecondary,
    fontFamily: fonts.body,
    fontSize: 13,
    lineHeight: 16,
    textAlign: 'center',

    // Description → Email
    marginBottom: 38,
  },

  /* EMAIL */

  emailSection: {
    marginBottom: 27,
  },

  label: {
    color: colors.textSecondary,
    fontFamily: fonts.bold,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 10,
  },

  /* SEND EMAIL */

  sendButton: {
    width: '100%',
    height: 42,
    backgroundColor: colors.primary,
    borderRadius: 5,
    alignItems: 'center',
    justifyContent: 'center',
  },

  sendButtonText: {
    color: colors.white,
    fontFamily: fonts.semiBold,
    fontSize: 12,
    fontWeight: '600',
  },

  pasteLinkButton: {
    alignSelf: 'center',
    marginTop: 18,
    paddingVertical: 6,
    paddingHorizontal: 8,
  },

  pasteLinkText: {
    color: colors.link,
    fontFamily: fonts.medium,
    fontSize: 12,
    textDecorationLine: 'underline',
  },

});