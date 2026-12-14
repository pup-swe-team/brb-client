import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius } from '../../theme';
import { OrderStatus } from '../types';

const MAP: Record<OrderStatus, { bg: string; fg: string }> = {
  Requested: { bg: colors.accent, fg: colors.sun900 },
  Confirmed: { bg: colors.success, fg: colors.white },
  Active: { bg: colors.info, fg: colors.white },
  Overdue: { bg: colors.error, fg: colors.white },
  Unreturned: { bg: colors.errorDark, fg: colors.white },
  Returned: { bg: colors.success, fg: colors.white },
  Completed: { bg: colors.success, fg: colors.white },
  Disputed: { bg: colors.error, fg: colors.white },
  Declined: { bg: colors.error, fg: colors.white },
  Expired: { bg: colors.textMuted, fg: colors.white },
  Cancelled: { bg: colors.textMuted, fg: colors.white },
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  const { bg, fg } = MAP[status] ?? { bg: colors.primarySoft, fg: colors.primary };
  return (
    <View style={[s.pill, { backgroundColor: bg }]}>
      <Text style={[s.label, { color: fg }]}>{status}</Text>
    </View>
  );
}

const s = StyleSheet.create({
  pill: {
    alignSelf: 'flex-start',
    borderRadius: radius.pill,
    paddingHorizontal: 10,
    paddingVertical: 3,
    alignItems: 'center',
    justifyContent: 'center',
  },
  label: {
    fontFamily: fonts.bold,
    fontSize: 10,
    fontWeight: '700',
    letterSpacing: 0.1,
  },
});
