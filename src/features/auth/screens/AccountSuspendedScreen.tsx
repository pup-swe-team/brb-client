import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { ScreenContainer } from '../../../shared/components';
import { colors, fonts, radius } from '../../../theme';

export default function AccountSuspendedScreen({ navigation }: any) {
  return (
    <ScreenContainer auth>
      <View style={styles.container}>
        <View style={styles.iconCircle}>
          <Ionicons name="ban-outline" size={31} color={colors.error} />
        </View>

        <Text style={styles.title}>Account Suspended</Text>

        <Text style={styles.description}>
          Your CoPUP account can&apos;t be used right now. If you think this is a
          mistake, email us at
        </Text>

        <Text style={styles.email}>CoPUPsupport@gmail.com</Text>

        <Text style={styles.description}>and we’ll take a look.</Text>

        <Pressable
          style={styles.button}
          onPress={() => navigation.navigate('Login')}
        >
          <Text style={styles.buttonText}>Back to Login</Text>
        </Pressable>
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 22,
    paddingBottom: 80,
  },
  iconCircle: {
    width: 70,
    height: 70,
    borderRadius: 35,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 17,
  },
  title: {
    fontFamily: fonts.heading,
    color: colors.text,
    fontSize: 20,
    fontWeight: '700',
    marginBottom: 12,
    textAlign: 'center',
  },
  description: {
    fontFamily: fonts.body,
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
    textAlign: 'center',
  },
  email: {
    fontFamily: fonts.bold,
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 18,
    textAlign: 'center',
  },
  button: {
    width: '100%',
    height: 44,
    backgroundColor: colors.primary,
    borderRadius: radius.button,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  buttonText: {
    fontFamily: fonts.bold,
    color: colors.white,
    fontSize: 13,
    fontWeight: '700',
  },
});
