import React, { useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from 'react-native';

import { colors, fonts } from '../../../theme';
import {
  USE_MOCK,
  clearAuthTokens,
  getAccessToken,
  getRefreshToken,
  isJwtExpired,
  refreshAccessToken,
} from '../../../services/http';

export default function LandingScreen({ navigation }: any) {
  const [checkingSession, setCheckingSession] = useState(false);

  // Landing is always the first screen. If a valid session is saved (or can be
  // silently refreshed with the refresh token), Get Started resumes it (Tabs);
  // otherwise it prompts the user at Login.
  const handleGetStarted = async () => {
    if (checkingSession) return;
    setCheckingSession(true);
    try {
      const access = await getAccessToken();
      if (USE_MOCK) {
        navigation.navigate(access ? 'Tabs' : 'Login');
        return;
      }

      const refresh = await getRefreshToken();
      if (!access && !refresh) {
        navigation.navigate('Login');
        return;
      }

      if (access && !isJwtExpired(access)) {
        navigation.navigate('Tabs');
        return;
      }

      if (!refresh) {
        await clearAuthTokens();
        navigation.navigate('Login', { sessionExpired: true });
        return;
      }

      try {
        const refreshed = await refreshAccessToken({ notifyOnFail: false });
        if (refreshed) {
          navigation.navigate('Tabs');
        } else {
          navigation.navigate('Login', { sessionExpired: true });
        }
      } catch {
        // Keep stored tokens on network/cold-start timeout so Tabs can retry.
        navigation.navigate('Tabs');
      }
    } catch {
      navigation.navigate('Login');
    } finally {
      setCheckingSession(false);
    }
  };

  return (
    <View style={styles.screen}>

      <StatusBar
        barStyle="dark-content"
      />

      <View style={styles.content}>

        {/* CoPUP Logo */}
        <Image
          source={require('../../../../assets/Logo.png')}
          style={styles.logo}
          resizeMode="contain"
        />

        {/* Landing Text */}
        <View style={styles.textContainer}>
          <Text style={styles.title}>
            Your Campus Library,
          </Text>

          <Text style={styles.subtitle}>
            Powered by Students.
          </Text>
        </View>

        {/* Get Started Button */}
        <Pressable
          disabled={checkingSession}
          style={({ pressed }) => [
            styles.button,
            pressed && styles.buttonPressed,
          ]}
          onPress={handleGetStarted}
        >
          {checkingSession ? (
            <ActivityIndicator color={colors.white} />
          ) : (
            <Text style={styles.buttonText}>
              Get Started
            </Text>
          )}
        </Pressable>

      </View>

    </View>
  );
}

const styles = StyleSheet.create({

  screen: {
    flex: 1,
    backgroundColor: colors.ground,
  },

  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 24,
    paddingTop: 60,
    paddingBottom: 40,
  },

  logo: {
    width: 190,
    height: 190,
    marginBottom: 28,
  },

  textContainer: {
    alignItems: 'center',
    marginBottom: 130,
  },

  title: {
    color: colors.primary,
    fontSize: 22,
    fontWeight: '700',
    fontFamily: fonts.heading,
    textAlign: 'center',
  },

  subtitle: {
    color: colors.primary,
    fontSize: 22,
    fontWeight: '700',
    fontFamily: fonts.heading,
    textAlign: 'center',
  },

  button: {
    width: '100%',
    height: 52,
    backgroundColor: colors.primary,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },

  buttonPressed: {
    opacity: 0.85,
  },

  buttonText: {
    color: colors.white,
    fontSize: 15,
    fontWeight: '700',
    fontFamily: fonts.bold,
  },

});