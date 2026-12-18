import React, { useCallback, useEffect, useState } from 'react';
import { AppState, Text } from 'react-native';
import * as Linking from 'expo-linking';

import {
  NavigationContainer,
  DefaultTheme,
  LinkingOptions,
  createNavigationContainerRef,
} from '@react-navigation/native';

import {
  createNativeStackNavigator,
} from '@react-navigation/native-stack';

import {
  createBottomTabNavigator,
} from '@react-navigation/bottom-tabs';

import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

/* =========================================================
   AUTH SCREENS
========================================================= */

import LandingScreen from '../features/auth/screens/LandingScreen';
import LoginScreen from '../features/auth/screens/LoginScreen';
import RegisterScreen from '../features/auth/screens/RegisterScreen';
import VerifyEmailScreen from '../features/auth/screens/VerifyEmailScreen';
import EmailVerifiedScreen from '../features/auth/screens/EmailVerifiedScreen';
import AccountSuspendedScreen from '../features/auth/screens/AccountSuspendedScreen';
import SignUpMessageScreen from '../features/auth/screens/SignUpMessageScreen';
import ForgotPasswordScreen from '../features/auth/screens/ForgotPasswordScreen';
import PasswordResetSentScreen from '../features/auth/screens/PasswordResetSentScreen';
import TermsScreen from '../features/auth/screens/TermsScreen';
import PrivacyScreen from '../features/auth/screens/PrivacyScreen';
import NewPasswordScreen from '../features/auth/screens/NewPasswordScreen';
import ItemDetailScreen from '../features/listings/screens/ItemDetailScreen';
import AddItemScreen from '../features/listings/screens/AddItemScreen';
import MyListingsScreen from '../features/listings/screens/MyListingsScreen';

/* =========================================================
   ORDERS + ADMIN (Sprint 3)
========================================================= */

import OrderDetailScreen from '../features/orders/screens/OrderDetailScreen';
import HandoverCodeScreen from '../features/orders/screens/HandoverCodeScreen';
import ReturnCodeScreen from '../features/orders/screens/ReturnCodeScreen';
import ReportDamageScreen from '../features/orders/screens/ReportDamageScreen';
import { AdminCaseScreen } from '../features/admin/screens/AdminCaseScreen';

/* =========================================================
   NOTIFICATIONS + REVIEWS (Sprint 4)
========================================================= */

import NotificationsScreen from '../features/notifications/screens/NotificationsScreen';
import ReviewFormScreen from '../features/reviews/screens/ReviewFormScreen';

/* =========================================================
   CHAT + DISPUTES (Sprint 5)
========================================================= */

import ChatListScreen from '../features/chat/screens/ChatListScreen';
import ChatThreadScreen from '../features/chat/screens/ChatThreadScreen';
import {
  getUnreadChatCount,
  onChatUnreadChanged,
} from '../features/chat/services/chatService';
import DisputeResponseScreen from '../features/orders/screens/DisputeResponseScreen';
import PastOrdersScreen from '../features/orders/screens/PastOrdersScreen';
import AllReviewsScreen from '../features/reviews/screens/AllReviewsScreen';


/* =========================================================
   DASHBOARD
========================================================= */

import HomeScreen from '../features/dashboard/screens/HomeScreen';
import { ComponentGallery } from '../features/gallery/ComponentGallery';

/* =========================================================
   LISTINGS
========================================================= */

import SearchScreen from '../features/search/screens/SearchScreen';

/* =========================================================
   PROFILE
========================================================= */

import ProfileScreen from '../features/profile/screens/ProfileScreen';
import VerifyIdentityScreen from '../features/profile/screens/VerifyIdentityScreen';
import LenderProfileScreen from '../features/profile/screens/LenderProfileScreen';
import AccountSettingsScreen from '../features/profile/screens/AccountSettingsScreen';
import EditProfileScreen from '../features/profile/screens/EditProfileScreen';
import ChangePasswordScreen from '../features/profile/screens/ChangePasswordScreen';
import ChangeEmailScreen from '../features/profile/screens/ChangeEmailScreen';
import NotificationPreferencesScreen from '../features/profile/screens/NotificationPreferencesScreen';
import DeactivateAccountScreen from '../features/profile/screens/DeactivateAccountScreen';

/* =========================================================
   SHARED
========================================================= */

import { ScreenContainer } from '../shared/components';
import { onSessionExpired } from '../services/http';
import { colors, fonts, spacing } from '../theme';

/* =========================================================
   TYPES
========================================================= */

import type {
  RootStackParamList,
  TabParamList,
} from './types';

/* =========================================================
   NAVIGATORS
========================================================= */

const Stack =
  createNativeStackNavigator<RootStackParamList>();

const Tab =
  createBottomTabNavigator<TabParamList>();

// Height of the tab bar's own content (icon + label), excluding the
// device's bottom safe area (Android nav buttons / gesture bar, iPhone home bar).
const TAB_BAR_CONTENT_HEIGHT = 54;

/* =========================================================
   TEMPORARY STUB SCREEN
========================================================= */

function StubScreen({
  label,
}: {
  label: string;
}) {
  return (
    <ScreenContainer edges={['top']}>
      <Text>{label}</Text>
    </ScreenContainer>
  );
}

/* =========================================================
   MAIN TAB NAVIGATION
========================================================= */

function MainTabs() {
  const insets = useSafeAreaInsets();
  const [unreadChatCount, setUnreadChatCount] = useState(0);

  const refreshUnreadChats = useCallback(() => {
    getUnreadChatCount()
      .then(setUnreadChatCount)
      .catch(() => {});
  }, []);

  useEffect(() => {
    refreshUnreadChats();
    const unsubscribe = onChatUnreadChanged(refreshUnreadChats);
    const interval = setInterval(refreshUnreadChats, 15000);
    const appStateSub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshUnreadChats();
    });
    return () => {
      unsubscribe();
      clearInterval(interval);
      appStateSub.remove();
    };
  }, [refreshUnreadChats]);

  // Pad the bar by the real bottom inset so the system navigation never
  // covers it. A fixed height ignores the inset.
  const tabBarPaddingBottom = Math.max(insets.bottom, spacing.sm);

  return (
    <Tab.Navigator
      screenListeners={{
        focus: refreshUnreadChats,
      }}
      screenOptions={({ route }) => ({
        headerShown: false,

        tabBarActiveTintColor:
          colors.primary,

        tabBarInactiveTintColor:
          colors.textMuted,

        tabBarStyle: {
          backgroundColor:
            colors.white,

          borderTopColor:
            colors.border,

          height:
            TAB_BAR_CONTENT_HEIGHT +
            spacing.sm +
            tabBarPaddingBottom,

          paddingTop: spacing.sm,

          paddingBottom: tabBarPaddingBottom,
        },

        tabBarLabelStyle: {
          fontSize: 11,
          fontFamily: fonts.medium,
        },

        tabBarIcon: ({
          color,
          size,
          focused,
        }) => {
          let iconName:
            keyof typeof Ionicons.glyphMap;

          switch (route.name) {
            case 'Home':
              iconName = focused
                ? 'home'
                : 'home-outline';
              break;

            case 'Search':
              iconName = focused
                ? 'search'
                : 'search-outline';
              break;

            case 'AddItem':
              iconName = focused
                ? 'add-circle'
                : 'add-circle-outline';
              break;

            case 'Chat':
              iconName = focused
                ? 'chatbubbles'
                : 'chatbubbles-outline';
              break;

            case 'Profile':
              iconName = focused
                ? 'person'
                : 'person-outline';
              break;

            default:
              iconName =
                'ellipse-outline';
          }

          return (
            <Ionicons
              name={iconName}
              size={size}
              color={color}
            />
          );
        },
      })}
    >
      {/* =================================================
          HOME
      ================================================= */}

      <Tab.Screen
        name="Home"
        component={HomeScreen}
        options={{
          title: 'Home',
        }}
      />

      {/* =================================================
          SEARCH
      ================================================= */}

      <Tab.Screen
        name="Search"
        component={SearchScreen}
        options={{
          title: 'Search',
        }}
      />

      {/* =================================================
          ADD ITEM
      ================================================= */}

      <Tab.Screen
        name="AddItem"
        component={AddItemScreen}
        options={{ title: 'Add Item' }}
      />

      {/* =================================================
          CHAT (Sprint 5)
      ================================================= */}

      <Tab.Screen
        name="Chat"
        component={ChatListScreen}
        options={{
          title: 'Chat',
          tabBarBadge:
            unreadChatCount > 0
              ? unreadChatCount > 99
                ? '99+'
                : unreadChatCount
              : undefined,
          tabBarBadgeStyle: {
            backgroundColor: colors.primary,
            color: colors.white,
            fontSize: 10,
            fontWeight: '700',
            fontFamily: fonts.bold,
          },
        }}
      />

      {/* =================================================
          PROFILE
      ================================================= */}

      <Tab.Screen
        name="Profile"
        component={ProfileScreen}
        options={{
          title: 'Profile',
        }}
      />
    </Tab.Navigator>
  );
}

/* =========================================================
   DEEP LINKING
========================================================= */

const linking: LinkingOptions<RootStackParamList> = {
  prefixes: [Linking.createURL('/'), 'brb://'],

  config: {
    screens: {
      Landing: 'landing',
      Login: 'login',
      Register: 'register',
      VerifyEmail: 'auth/verify-email',
      EmailVerified: 'auth/email-verified',
      AccountSuspended: 'auth/account-suspended',
      SignUpMessage: 'auth/signup-message',
      ForgotPassword: 'auth/forgot-password',
      PasswordResetSent: 'auth/password-reset-sent',
      NewPassword: 'auth/reset-password',
      Terms: 'terms',
      Privacy: 'privacy',
      Tabs: {
        screens: {
          Home: 'home',
          Search: 'search',
          AddItem: 'add-item',
          Chat: 'chat',
          Profile: 'profile',
        },
      },
      EditProfile: 'profile/edit',
      AccountSettings: 'settings',
      ChangePassword: 'settings/change-password',
      ChangeEmail: 'settings/change-email',
      NotificationPreferences: 'settings/notifications',
      DeactivateAccount: 'settings/deactivate',
      Notifications: 'notifications',
      VerifyIdentity: 'verify-identity',
      MyListings: 'my-listings',
      Gallery: 'gallery',
      ChatThread: 'chat/:conversationId',
      DisputeResponse: 'orders/:orderId/dispute-response',
    },
  },
};

/* =========================================================
   ROOT NAVIGATION
========================================================= */

const navigationRef =
  createNavigationContainerRef<RootStackParamList>();

const AUTH_ROUTE_NAMES = new Set<string>([
  'Landing',
  'Login',
  'Register',
  'VerifyEmail',
  'EmailVerified',
  'ForgotPassword',
  'NewPassword',
  'PasswordResetSent',
  'Terms',
  'Privacy',
  'AccountSuspended',
]);

export function RootNavigator() {
  // Always open on the Landing page. A saved session is resumed from there
  // (Landing -> Get Started goes straight to Tabs), so testers never skip the
  // Landing page just because a token is still stored on the device.
  const initialRoute: keyof RootStackParamList = 'Landing';

  useEffect(() => {
    return onSessionExpired(() => {
      if (!navigationRef.isReady()) return;
      const currentRoute = navigationRef.getCurrentRoute()?.name;
      if (currentRoute && AUTH_ROUTE_NAMES.has(currentRoute)) return;
      navigationRef.reset({
        index: 0,
        routes: [{ name: 'Login', params: { sessionExpired: true } }],
      });
    });
  }, []);

  return (
    <NavigationContainer
      ref={navigationRef}
      linking={linking}
      theme={{
        ...DefaultTheme,

        colors: {
          ...DefaultTheme.colors,

          background:
            colors.bg,

          card:
            colors.white,

          text:
            colors.text,

          border:
            colors.border,

          primary:
            colors.primary,
        },
      }}
    >
      <Stack.Navigator
        initialRouteName={initialRoute}
        screenOptions={{
          headerShown: false,
        }}
      >
        {/* =================================================
            AUTHENTICATION
        ================================================= */}

        <Stack.Screen
          name="Landing"
          component={LandingScreen}
        />

        <Stack.Screen
          name="Login"
          component={LoginScreen}
        />

        <Stack.Screen
          name="Register"
          component={RegisterScreen}
        />

        <Stack.Screen
          name="VerifyEmail"
          component={VerifyEmailScreen}
        />

        <Stack.Screen
          name="EmailVerified"
          component={EmailVerifiedScreen}
        />

        <Stack.Screen
          name="AccountSuspended"
          component={AccountSuspendedScreen}
        />

        <Stack.Screen
          name="SignUpMessage"
          component={SignUpMessageScreen}
        />

        <Stack.Screen
          name="ForgotPassword"
          component={ForgotPasswordScreen}
        />

        <Stack.Screen
          name="PasswordResetSent"
          component={PasswordResetSentScreen}
        />

        <Stack.Screen
          name="NewPassword"
          component={NewPasswordScreen}
        />

        <Stack.Screen
          name="Terms"
          component={TermsScreen}
        />

        <Stack.Screen
          name="Privacy"
          component={PrivacyScreen}
        />

        {/* =================================================
            MAIN APPLICATION
        ================================================= */}

        <Stack.Screen
          name="Tabs"
          component={MainTabs}
        />
        <Stack.Screen
          name="ItemDetail"
          component={ItemDetailScreen}
        />
        <Stack.Screen
          name="VerifyIdentity"
          component={VerifyIdentityScreen}
        />
        <Stack.Screen
          name="LenderProfile"
          component={LenderProfileScreen}
        />
        <Stack.Screen
          name="MyListings"
          component={MyListingsScreen}
        />
        <Stack.Screen
          name="EditListing"
          component={AddItemScreen}
        />
        <Stack.Screen
          name="AccountSettings"
          component={AccountSettingsScreen}
        />
        <Stack.Screen
          name="EditProfile"
          component={EditProfileScreen}
        />
        <Stack.Screen
          name="ChangePassword"
          component={ChangePasswordScreen}
        />
        <Stack.Screen
          name="ChangeEmail"
          component={ChangeEmailScreen}
        />
        <Stack.Screen
          name="NotificationPreferences"
          component={NotificationPreferencesScreen}
        />
        <Stack.Screen
          name="DeactivateAccount"
          component={DeactivateAccountScreen}
        />

        {/* =================================================
            ORDERS + ADMIN (Sprint 3)
        ================================================= */}

        <Stack.Screen
          name="OrderDetail"
          component={OrderDetailScreen}
        />
        <Stack.Screen
          name="HandoverCode"
          component={HandoverCodeScreen}
        />
        <Stack.Screen
          name="ReturnCode"
          component={ReturnCodeScreen}
        />
        <Stack.Screen
          name="ReportDamage"
          component={ReportDamageScreen}
        />
        <Stack.Screen
          name="AdminCase"
          component={AdminCaseScreen}
        />
        <Stack.Screen
          name="Notifications"
          component={NotificationsScreen}
        />
        <Stack.Screen
          name="ReviewForm"
          component={ReviewFormScreen}
        />

        {/* =================================================
            CHAT + DISPUTES (Sprint 5)
        ================================================= */}

        <Stack.Screen
          name="ChatThread"
          component={ChatThreadScreen}
        />
        <Stack.Screen
          name="DisputeResponse"
          component={DisputeResponseScreen}
        />
        <Stack.Screen
          name="PastOrders"
          component={PastOrdersScreen}
        />
        <Stack.Screen
          name="AllReviews"
          component={AllReviewsScreen}
        />

        {/* =================================================
            COMPONENT GALLERY
        ================================================= */}

        <Stack.Screen
          name="Gallery"
          component={ComponentGallery}
        />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default RootNavigator;