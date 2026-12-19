import React, { useMemo, useState } from 'react';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { colors, fonts, radius, spacing } from '../../../theme';
import { Button } from '../../../shared/components';
import { CATEGORIES, EMPTY_FILTERS, LOCATIONS, RATING_OPTIONS, SearchFilters } from '../types';

type Props = {
  visible: boolean;
  filters: SearchFilters;
  onApply: (filters: SearchFilters) => void;
  onClose: () => void;
};

type DateTarget = 'from' | 'to';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

function toISODate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

function parseISODate(value: string): Date {
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
}

function formatDisplayDate(value: string): string {
  if (!value) return 'Select date';
  const date = parseISODate(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
}

type DateErrors = { from?: string; to?: string };
function validate(f: SearchFilters): DateErrors {
  const from = f.availableFrom.trim();
  const to = f.availableTo.trim();
  const e: DateErrors = {};
  if (from && to && to < from) e.to = 'End date must be on or after the start date.';
  return e;
}

function DatePickerCalendar({
  target,
  availableFrom,
  availableTo,
  onSelect,
  onClose,
}: {
  target: DateTarget;
  availableFrom: string;
  availableTo: string;
  onSelect: (isoDate: string) => void;
  onClose: () => void;
}) {
  const selectedDate = target === 'from' ? availableFrom : availableTo;
  const minDate = target === 'to' && availableFrom ? availableFrom : undefined;

  const [month, setMonth] = useState(() => {
    const initial = selectedDate
      ? parseISODate(selectedDate)
      : target === 'to' && availableFrom
      ? parseISODate(availableFrom)
      : new Date();
    return new Date(initial.getFullYear(), initial.getMonth(), 1);
  });

  const monthLabel = month.toLocaleDateString('en-US', { month: 'long', year: 'numeric' });

  const days = useMemo(() => {
    const firstWeekday = new Date(month.getFullYear(), month.getMonth(), 1).getDay();
    const totalDays = new Date(month.getFullYear(), month.getMonth() + 1, 0).getDate();
    return [
      ...Array.from({ length: firstWeekday }, () => null),
      ...Array.from({ length: totalDays }, (_, i) => i + 1),
    ];
  }, [month]);

  const changeMonth = (delta: number) => {
    setMonth((prev) => new Date(prev.getFullYear(), prev.getMonth() + delta, 1));
  };

  return (
    <View style={s.calendarCard}>
      <View style={s.calendarHeader}>
        <Text style={s.calendarTitle}>
          Select {target === 'from' ? 'start' : 'end'} date
        </Text>
        <Pressable onPress={onClose} hitSlop={10} accessibilityRole="button" accessibilityLabel="Close calendar">
          <Ionicons name="close" size={18} color={colors.textMuted} />
        </Pressable>
      </View>

      <View style={s.monthRow}>
        <Pressable onPress={() => changeMonth(-1)} hitSlop={10} style={s.monthArrow} accessibilityLabel="Previous month">
          <Ionicons name="chevron-back" size={18} color={colors.primary} />
        </Pressable>
        <Text style={s.monthLabel}>{monthLabel}</Text>
        <Pressable onPress={() => changeMonth(1)} hitSlop={10} style={s.monthArrow} accessibilityLabel="Next month">
          <Ionicons name="chevron-forward" size={18} color={colors.primary} />
        </Pressable>
      </View>

      <View style={s.weekRow}>
        {WEEKDAYS.map((day) => (
          <Text key={day} style={s.weekday}>{day}</Text>
        ))}
      </View>

      <View style={s.daysGrid}>
        {days.map((day, idx) => {
          if (day === null) {
            return <View key={`blank-${idx}`} style={s.dayCell} />;
          }
          const iso = toISODate(new Date(month.getFullYear(), month.getMonth(), day));
          const disabled = Boolean(minDate && iso < minDate);
          const isSelected = iso === selectedDate;
          const isInRange = Boolean(availableFrom && availableTo && iso > availableFrom && iso < availableTo);
          const isEndpoint = iso === availableFrom || iso === availableTo;

          return (
            <Pressable
              key={iso}
              disabled={disabled}
              onPress={() => onSelect(iso)}
              style={[
                s.dayCell,
                isInRange && s.dayInRange,
                (isSelected || isEndpoint) && s.daySelected,
                disabled && s.dayDisabled,
              ]}
              accessibilityRole="button"
              accessibilityState={{ selected: isSelected, disabled }}
            >
              <Text
                style={[
                  s.dayText,
                  isInRange && s.dayTextInRange,
                  (isSelected || isEndpoint) && s.dayTextSelected,
                  disabled && s.dayTextDisabled,
                ]}
              >
                {day}
              </Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function Chip({ label, active, onPress }: { label: string; active: boolean; onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: active }}
      style={[s.chip, active && s.chipActive]}
    >
      <Text style={[s.chipText, active && s.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

function FilterContent({
  filters,
  onApply,
  onClose,
}: {
  filters: SearchFilters;
  onApply: (filters: SearchFilters) => void;
  onClose: () => void;
}) {
  const [draft, setDraft] = useState<SearchFilters>(filters);
  const [errors, setErrors] = useState<DateErrors>({});
  const [activeDateTarget, setActiveDateTarget] = useState<DateTarget | null>(null);

  const selectDate = (target: DateTarget, isoDate: string) => {
    setDraft((prev) => {
      if (target === 'from') {
        const nextTo = prev.availableTo && prev.availableTo < isoDate ? '' : prev.availableTo;
        return { ...prev, availableFrom: isoDate, availableTo: nextTo };
      }
      return { ...prev, availableTo: isoDate };
    });
    setErrors({});
    setActiveDateTarget(null);
  };

  const apply = () => {
    const e = validate(draft);
    setErrors(e);
    if (e.from || e.to) return;
    onApply({ ...draft, availableFrom: draft.availableFrom.trim(), availableTo: draft.availableTo.trim() });
  };

  const reset = () => {
    setDraft(EMPTY_FILTERS);
    setErrors({});
    setActiveDateTarget(null);
  };

  return (
    <KeyboardAvoidingView style={s.backdrop} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Pressable style={{ flex: 1 }} onPress={onClose} accessibilityLabel="Close filters" />

      <View style={s.sheet}>
        <View style={s.sheetHeader}>
          <Text style={s.title}>Filters</Text>
          <Pressable onPress={onClose} hitSlop={12} accessibilityRole="button" accessibilityLabel="Close">
            <Ionicons name="close" size={20} color={colors.text} />
          </Pressable>
        </View>

        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={s.body}>
          <View style={s.section}>
            <Text style={s.label}>Category</Text>
            <View style={s.chips}>
              <Chip label="All" active={draft.category === null} onPress={() => setDraft({ ...draft, category: null })} />
              {CATEGORIES.map((c) => (
                <Chip key={c} label={c} active={draft.category === c} onPress={() => setDraft({ ...draft, category: c })} />
              ))}
            </View>
          </View>

          <View style={s.section}>
            <Text style={s.label}>Location</Text>
            <View style={s.chips}>
              <Chip label="All" active={draft.location === null} onPress={() => setDraft({ ...draft, location: null })} />
              {LOCATIONS.map((l) => (
                <Chip key={l} label={l} active={draft.location === l} onPress={() => setDraft({ ...draft, location: l })} />
              ))}
            </View>
          </View>

          <View style={s.section}>
            <Text style={s.label}>Minimum rating</Text>
            <View style={s.chips}>
              {RATING_OPTIONS.map((r) => (
                <Chip
                  key={r.label}
                  label={r.label}
                  active={draft.minRating === r.value}
                  onPress={() => setDraft({ ...draft, minRating: r.value })}
                />
              ))}
            </View>
          </View>

          <View style={s.section}>
            <Text style={s.label}>Availability dates</Text>
            <View style={s.row}>
              <View style={s.dateFieldWrap}>
                <Text style={s.dateFieldLabel}>From</Text>
                <Pressable
                  onPress={() => setActiveDateTarget((prev) => (prev === 'from' ? null : 'from'))}
                  style={[s.dateField, activeDateTarget === 'from' && s.dateFieldActive, errors.from && s.dateFieldError]}
                  accessibilityRole="button"
                  accessibilityLabel="Pick start date"
                >
                  <Ionicons name="calendar-outline" size={16} color={draft.availableFrom ? colors.primary : colors.textMuted} />
                  <Text style={[s.dateFieldText, !draft.availableFrom && s.dateFieldPlaceholder]} numberOfLines={1}>
                    {formatDisplayDate(draft.availableFrom)}
                  </Text>
                  {draft.availableFrom ? (
                    <Pressable
                      onPress={() => {
                        setDraft((prev) => ({ ...prev, availableFrom: '' }));
                        setErrors({});
                      }}
                      hitSlop={8}
                      accessibilityLabel="Clear start date"
                    >
                      <Ionicons name="close-circle" size={15} color={colors.textMuted} />
                    </Pressable>
                  ) : null}
                </Pressable>
                {errors.from ? <Text style={s.errorText}>{errors.from}</Text> : null}
              </View>

              <View style={s.dateFieldWrap}>
                <Text style={s.dateFieldLabel}>To</Text>
                <Pressable
                  onPress={() => setActiveDateTarget((prev) => (prev === 'to' ? null : 'to'))}
                  style={[s.dateField, activeDateTarget === 'to' && s.dateFieldActive, errors.to && s.dateFieldError]}
                  accessibilityRole="button"
                  accessibilityLabel="Pick end date"
                >
                  <Ionicons name="calendar-outline" size={16} color={draft.availableTo ? colors.primary : colors.textMuted} />
                  <Text style={[s.dateFieldText, !draft.availableTo && s.dateFieldPlaceholder]} numberOfLines={1}>
                    {formatDisplayDate(draft.availableTo)}
                  </Text>
                  {draft.availableTo ? (
                    <Pressable
                      onPress={() => {
                        setDraft((prev) => ({ ...prev, availableTo: '' }));
                        setErrors({});
                      }}
                      hitSlop={8}
                      accessibilityLabel="Clear end date"
                    >
                      <Ionicons name="close-circle" size={15} color={colors.textMuted} />
                    </Pressable>
                  ) : null}
                </Pressable>
                {errors.to ? <Text style={s.errorText}>{errors.to}</Text> : null}
              </View>
            </View>

            {activeDateTarget ? (
              <DatePickerCalendar
                target={activeDateTarget}
                availableFrom={draft.availableFrom}
                availableTo={draft.availableTo}
                onSelect={(iso) => selectDate(activeDateTarget, iso)}
                onClose={() => setActiveDateTarget(null)}
              />
            ) : null}

            <Text style={s.hint}>Shows listings that are available for the whole range. One date works too.</Text>
          </View>
        </ScrollView>

        <View style={s.row}>
          <View style={{ flex: 1 }}>
            <Button title="Reset" variant="secondary" onPress={reset} />
          </View>
          <View style={{ flex: 1 }}>
            <Button title="Apply" onPress={apply} />
          </View>
        </View>
      </View>
    </KeyboardAvoidingView>
  );
}

export function FilterModal({ visible, filters, onApply, onClose }: Props) {
  return (
    <Modal transparent visible={visible} animationType="slide" onRequestClose={onClose}>
      {visible ? (
        <FilterContent filters={filters} onApply={onApply} onClose={onClose} />
      ) : null}
    </Modal>
  );
}

const s = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: colors.overlay, justifyContent: 'flex-end' },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 16,
    borderTopRightRadius: 16,
    padding: spacing.lg,
    gap: spacing.md,
    maxHeight: '88%',
  },
  sheetHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  title: { color: colors.text, fontSize: 14, fontWeight: '700' },
  body: { gap: spacing.md, paddingBottom: spacing.sm },
  section: { gap: spacing.sm },
  label: { color: colors.text, fontSize: 12, fontWeight: '700' },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 6,
    borderRadius: radius.button,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.white,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { color: colors.primaryDark, fontSize: 10, fontWeight: '600' },
  chipTextActive: { color: colors.white },
  row: { flexDirection: 'row', gap: spacing.sm },
  hint: { color: colors.textSecondary, fontSize: 10, fontFamily: fonts.regular },
  dateFieldWrap: { flex: 1, gap: 4 },
  dateFieldLabel: { color: colors.textSecondary, fontSize: 11, fontFamily: fonts.medium },
  dateField: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    minHeight: 42,
    paddingHorizontal: 10,
    borderRadius: radius.input,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.white,
  },
  dateFieldActive: {
    borderColor: colors.primary,
    backgroundColor: colors.primarySoft,
  },
  dateFieldError: {
    borderColor: colors.error,
  },
  dateFieldText: {
    flex: 1,
    fontSize: 12,
    fontFamily: fonts.medium,
    color: colors.text,
  },
  dateFieldPlaceholder: {
    color: colors.textMuted,
    fontFamily: fonts.regular,
  },
  errorText: {
    color: colors.error,
    fontSize: 10,
    fontFamily: fonts.medium,
  },
  calendarCard: {
    marginTop: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    backgroundColor: colors.bg,
    padding: spacing.md,
    gap: spacing.sm,
  },
  calendarHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  calendarTitle: {
    color: colors.textStrong,
    fontSize: 12,
    fontFamily: fonts.semiBold,
  },
  monthRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  monthArrow: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  monthLabel: {
    color: colors.text,
    fontSize: 13,
    fontFamily: fonts.heading,
    fontWeight: '700',
  },
  weekRow: {
    flexDirection: 'row',
  },
  weekday: {
    width: '14.2857%',
    textAlign: 'center',
    color: colors.textMuted,
    fontSize: 10,
    fontFamily: fonts.semiBold,
  },
  daysGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
  },
  dayCell: {
    width: '14.2857%',
    height: 34,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 17,
  },
  dayInRange: {
    backgroundColor: colors.primarySoft,
    borderRadius: 0,
  },
  daySelected: {
    backgroundColor: colors.primary,
    borderRadius: 17,
  },
  dayDisabled: {
    opacity: 0.3,
  },
  dayText: {
    color: colors.text,
    fontSize: 12,
    fontFamily: fonts.medium,
  },
  dayTextInRange: {
    color: colors.primaryDark,
  },
  dayTextSelected: {
    color: colors.white,
    fontFamily: fonts.bold,
    fontWeight: '700',
  },
  dayTextDisabled: {
    color: colors.textMuted,
  },
});