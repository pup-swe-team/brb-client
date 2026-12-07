import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { USE_MOCK } from '../../../services/http';
import { EmptyState, ScreenContainer, TopBar } from '../../../shared/components';
import { colors, radius, spacing, text } from '../../../theme';
import { getCurrentUser } from '../../auth/services/authService';
import { LenderReviewCard } from '../../profile/components/LenderReviewCard';
import { getLenderProfile } from '../../profile/services/lenderProfile';
import { LenderReview } from '../../profile/services/lenderTypes';
import { MOCK_LENDERS } from '../../profile/services/mockLenders';
import { getReceivedReviews } from '../services/reviewsService';

const STAR_FILTERS: ('All' | 5 | 4 | 3 | 2 | 1)[] = ['All', 5, 4, 3, 2, 1];

export default function AllReviewsScreen({ navigation, route }: any) {
  const role: 'Borrower' | 'Lender' =
    route?.params?.role === 'Lender' ? 'Lender' : 'Borrower';

  const [reviews, setReviews] = useState<LenderReview[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [starFilter, setStarFilter] = useState<'All' | 5 | 4 | 3 | 2 | 1>('All');

  const fetchReviews = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');

      try {
        const user = await getCurrentUser();
        const userIdStr = String(user.id);

        if (role === 'Borrower') {
          const borrowerReviews = await getReceivedReviews('Borrower', userIdStr);
          const strictlyBorrower = borrowerReviews.filter((r) => {
            if (r.target_role && r.target_role.toLowerCase() !== 'borrower') return false;
            if (r.role && r.role.toLowerCase() !== 'borrower') return false;
            const c = (r.comment || '').toLowerCase();
            if (
              c.includes('reliable lender') ||
              c.includes('great lender') ||
              c.includes('smooth handoff and the calculator was in perfect condition')
            ) {
              return false;
            }
            return true;
          });
          setReviews(strictlyBorrower);
          return;
        }

        let profileReviews: LenderReview[] = [];
        if (USE_MOCK) {
          const normalizedName = user.full_name.toLowerCase();
          const profile = Object.values(MOCK_LENDERS).find((lender) =>
            lender.fullName.toLowerCase().includes(normalizedName.split(' ')[0]),
          );
          profileReviews = profile?.reviews ?? [];
        } else {
          profileReviews = await getReceivedReviews('Lender', userIdStr);
          if (profileReviews.length === 0) {
            try {
              const profile = await getLenderProfile(userIdStr);
              profileReviews = profile.reviews ?? [];
            } catch {
              profileReviews = [];
            }
          }
        }

        const strictlyLender = profileReviews.filter((r) => {
          if (r.id && String(r.id).startsWith('br-')) return false;
          if (r.target_role && r.target_role.toLowerCase() !== 'lender') return false;
          if (r.role && r.role.toLowerCase() !== 'lender') return false;
          const c = (r.comment || '').toLowerCase();
          if (
            c.includes('great borrower') ||
            c.includes('careful borrower') ||
            c.includes('punctual borrower') ||
            c.includes('easy to communicate with during pickup and return')
          ) {
            return false;
          }
          return true;
        });

        setReviews(strictlyLender);
      } catch (err) {
        setError(
          err instanceof Error ? err.message : 'Unable to load your reviews.',
        );
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [role],
  );

  useFocusEffect(
    useCallback(() => {
      void fetchReviews(false);
    }, [fetchReviews]),
  );

  const averageRating = useMemo(() => {
    if (reviews.length === 0) return 0;
    const total = reviews.reduce((sum, r) => sum + Number(r.rating || 0), 0);
    return total / reviews.length;
  }, [reviews]);

  const filteredReviews = useMemo(() => {
    if (starFilter === 'All') return reviews;
    return reviews.filter((r) => Math.round(r.rating) === starFilter);
  }, [reviews, starFilter]);

  return (
    <View style={s.root}>
      <TopBar
        title={role === 'Lender' ? 'Lender Reviews Received' : 'Reviews Received'}
        onBack={() => navigation.goBack()}
      />

      <ScreenContainer padded={false}>
        {reviews.length > 0 ? (
          <View style={s.summaryBanner}>
            <View style={s.ratingRow}>
              <Ionicons name="star" size={22} color={colors.gold} />
              <Text style={s.avgValue}>{averageRating.toFixed(1)}</Text>
              <Text style={s.countLabel}>
                ({reviews.length} {reviews.length === 1 ? 'review' : 'reviews'})
              </Text>
            </View>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              contentContainerStyle={s.filterScroll}
            >
              {STAR_FILTERS.map((f) => {
                const active = starFilter === f;
                const label = f === 'All' ? 'All' : `${f} ★`;
                return (
                  <Pressable
                    key={String(f)}
                    style={[s.chip, active && s.chipActive]}
                    onPress={() => setStarFilter(f)}
                    accessibilityRole="button"
                    accessibilityState={{ selected: active }}
                  >
                    <Text style={[s.chipText, active && s.chipTextActive]}>
                      {label}
                    </Text>
                  </Pressable>
                );
              })}
            </ScrollView>
          </View>
        ) : null}

        {loading ? (
          <View style={s.center}>
            <ActivityIndicator color={colors.primary} size="large" />
          </View>
        ) : error ? (
          <View style={s.emptyWrap}>
            <EmptyState
              icon="alert-circle-outline"
              title="Reviews unavailable"
              message={error}
              actionLabel="Try Again"
              onAction={() => fetchReviews(false)}
            />
          </View>
        ) : (
          <FlatList
            data={filteredReviews}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => <LenderReviewCard review={item} />}
            contentContainerStyle={
              filteredReviews.length === 0 ? s.emptyList : s.list
            }
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => fetchReviews(true)}
                colors={[colors.primary]}
                tintColor={colors.primary}
              />
            }
            ListEmptyComponent={
              <EmptyState
                icon="star-outline"
                title={
                  starFilter === 'All'
                    ? 'No reviews received yet'
                    : `No ${starFilter}-star reviews`
                }
                message={
                  starFilter === 'All'
                    ? 'Reviews submitted by counterparties after completed orders will appear here.'
                    : 'Try selecting another rating filter above.'
                }
              />
            }
          />
        )}
      </ScreenContainer>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center' },
  emptyWrap: { flex: 1, justifyContent: 'center', padding: spacing.lg },
  summaryBanner: {
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
    paddingTop: spacing.md,
  },
  ratingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    paddingHorizontal: spacing.lg,
  },
  avgValue: {
    ...text.h2,
    color: colors.text,
  },
  countLabel: {
    ...text.caption,
    color: colors.textSecondary,
  },
  filterScroll: {
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.sm,
    gap: spacing.xs,
  },
  chip: {
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.bg,
  },
  chipActive: {
    backgroundColor: colors.primary,
    borderColor: colors.primary,
  },
  chipText: {
    ...text.caption,
    fontWeight: '600',
    color: colors.textSecondary,
  },
  chipTextActive: {
    color: colors.white,
  },
  list: {
    padding: spacing.lg,
  },
  emptyList: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
});
