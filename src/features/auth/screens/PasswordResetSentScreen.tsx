import React, { useState } from 'react';
import {
  Image,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { ScreenContainer } from '../../../shared/components';
import { colors, fonts } from '../../../theme';
import { PasteResetLinkModal } from '../components/PasteResetLinkModal';

export default function PasswordResetSentScreen({
  navigation,
  route,
}: any) {
  const email: string | undefined = route?.params?.email;
  const [modalVisible, setModalVisible] = useState(false);

  return (
    <ScreenContainer auth>
      <View style={styles.container}>

        {/* PASSWORD RESET SENT ICON */}
        <Image
          source={require('../../../../assets/password-reset-sent.png')}
          style={styles.sentIcon}
          resizeMode="contain"
        />

        {/* TITLE */}
        <Text style={styles.title}>
          Password Reset Email Sent!
        </Text>

        {/* DESCRIPTION */}
        <Text style={styles.description}>
          {email
            ? `Follow the instructions sent to ${email} in your PUP Webmail to reset your password.`
            : 'Follow the instructions sent in your PUP\nWebmail to reset your password.'}
        </Text>

        {/* PASTE RESET LINK */}
        <Pressable
          onPress={() => setModalVisible(true)}
          style={({ pressed }) => [
            styles.pasteButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.pasteText}>
            Paste reset link
          </Text>
        </Pressable>

        {/* BACK TO LOGIN */}
        <Pressable
          onPress={() => navigation.navigate('Login')}
          style={({ pressed }) => [
            styles.backButton,
            pressed && styles.pressed,
          ]}
        >
          <Text style={styles.backButtonText}>
            Back to Login
          </Text>
        </Pressable>

      </View>

      <PasteResetLinkModal
        visible={modalVisible}
        onClose={() => setModalVisible(false)}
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
    alignItems: 'center',
    paddingHorizontal: 17,

    // Move the whole content slightly down
    paddingTop: 175,
  },

  /*
   * Envelope icon
   */
  sentIcon: {
    width: 150,
    height: 115,

    // Icon → Title
    marginBottom: 48,
  },

  /*
   * Title
   */
  title: {
    color: colors.textSecondary,
    fontFamily: fonts.heading,
    fontSize: 17,
    fontWeight: '700',
    textAlign: 'center',

    // Title → Description
    marginBottom: 30,
  },

  /*
   * Description
   */
  description: {
    color: colors.textSecondary,
    fontFamily: fonts.body,
    fontSize: 12,
    lineHeight: 16,
    textAlign: 'center',

    // Description → Button
    marginBottom: 40,
  },

  /*
   * Paste reset link
   */
  pasteButton: {
    width: '100%',
    height: 42,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: colors.gold,
    backgroundColor: colors.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 10,
  },

  pasteText: {
    color: colors.warning,
    fontFamily: fonts.bold,
    fontSize: 12,
    fontWeight: '700',
  },

  /*
   * Back to Login
   */
  backButton: {
    width: '100%',
    height: 42,
    borderWidth: 1,
    borderColor: colors.primary,
    borderRadius: 6,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },

  backButtonText: {
    color: colors.primary,
    fontFamily: fonts.bold,
    fontSize: 12,
    fontWeight: '700',
  },

  pressed: {
    opacity: 0.7,
  },

});