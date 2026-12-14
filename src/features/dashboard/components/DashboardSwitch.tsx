import React, { useEffect } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { colors, fonts, radius, spacing } from '../../../theme';

export type DashboardRole = 'Borrower' | 'Lender';

// CP-203: Pill role switch matching CoPUP new design system (Crimson 700 active on Crimson 50 track).
export function DashboardSwitch({
  role,
  onChange,
  hasLenderRole = true,
}: {
  role: DashboardRole;
  onChange: (role: DashboardRole) => void;
  hasLenderRole?: boolean;
}) {
  useEffect(() => {
    if (!hasLenderRole && role !== 'Borrower') onChange('Borrower');
  }, [hasLenderRole, role, onChange]);

  if (!hasLenderRole) return null;

  const options: DashboardRole[] = ['Borrower', 'Lender'];
  return (
    <View style={s.container}>
      {options.map((option) => {
        const active = role === option;
        return (
          <Pressable
            key={option}
            style={[s.button, active && s.buttonActive]}
            onPress={() => onChange(option)}
            accessibilityRole="button"
            accessibilityState={{ selected: active }}
          >
            <Text style={[s.label, active && s.labelActive]}>{option}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

const s = StyleSheet.create({
  container: {
    flexDirection: 'row',
    marginHorizontal: spacing.lg,
    marginTop: spacing.md,
    marginBottom: spacing.md,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.crimson100,
    padding: 3,
  },
  button: {
    flex: 1,
    height: 34,
    borderRadius: radius.pill,
    alignItems: 'center',
    justifyContent: 'center',
  },
  buttonActive: {
    backgroundColor: colors.primary,
  },
  label: {
    fontFamily: fonts.semiBold,
    color: colors.text,
    fontSize: 12,
    fontWeight: '600',
  },
  labelActive: {
    fontFamily: fonts.bold,
    color: colors.white,
    fontWeight: '700',
  },
});
