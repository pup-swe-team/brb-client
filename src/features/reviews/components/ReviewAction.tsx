import React, { useCallback, useState } from 'react';
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';

import { Button, Card } from '../../../shared/components';
import { colors, radius, spacing, text } from '../../../theme';
import type { OrderActionProps } from '../../orders/components/orderActionProps';
import { getOrderReviewsPair, SubmittedReview } from '../services/reviewsService';

// OWNER: Izzy. CP-601 / FE-BUG-6004.
// Shows Rate & Review when not reviewed; displays both the user's submitted review
// and the counterparty's submitted review on Completed orders.

function ReviewSummaryCard({
  heading,
  subtitle,
  review,
}: {
  heading: string;
  subtitle?: string;
  review: SubmittedReview;
}) {
  return (
    <Card style={s.card}>
      <View style={s.header}>
        <View style={s.headingCol}>
          <Text style={text.title}>{heading}</Text>
          {subtitle ? <Text style={s.reviewerName}>{subtitle}</Text> : null}
        </View>
        <View style={s.stars}>
          {[1, 2, 3, 4, 5].map((star) => (
            <Ionicons
              key={star}
              name={star <= review.rating ? 'star' : 'star-outline'}
              size={16}
              color={colors.gold}
            />
          ))}
          <Text style={s.ratingText}>({review.rating.toFixed(1)})</Text>
        </View>
      </View>
      {review.comment ? (
        <Text style={[text.body, s.comment]}>{review.comment}</Text>
      ) : null}
      {review.createdAt ? (
        <Text style={text.caption}>Submitted on {review.createdAt.slice(0, 10)}</Text>
      ) : null}
    </Card>
  );
}

export function ReviewAction({ order, role, navigation }: OrderActionProps) {
  const [myReview, setMyReview] = useState<SubmittedReview | null>(null);
  const [counterpartReview, setCounterpartReview] = useState<SubmittedReview | null>(null);
  const [checking, setChecking] = useState(true);
  const [checkError, setCheckError] = useState(false);
  const [retry, setRetry] = useState(0);

  const orderId = String(order.id);
  const counterpartHeading =
    role === 'Lender' ? "Borrower's Review" : "Lender's Review";
  const counterpartFallbackName =
    role === 'Lender'
      ? order.borrowerName || order.counterpart || 'Borrower'
      : order.lenderName || order.counterpart || 'Lender';

  useFocusEffect(
    useCallback(() => {
      let active = true;
      void retry;

      async function checkReviews() {
        setChecking(true);
        setCheckError(false);

        try {
          const pair = await getOrderReviewsPair(order, role);

          if (active) {
            setMyReview(pair.myReview);
            setCounterpartReview(pair.counterpartReview);
          }
        } catch {
          if (active) {
            setCheckError(true);
          }
        } finally {
          if (active) {
            setChecking(false);
          }
        }
      }

      checkReviews();

      return () => {
        active = false;
      };
    }, [order, role, retry]),
  );

  if (checking) {
    return (
      <View style={s.loadingWrap}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  }

  if (checkError) {
    return (
      <View style={s.errorWrap}>
        <Text style={s.errorText}>Unable to check review status.</Text>

        <Button
          title="Try Again"
          variant="secondary"
          onPress={() => setRetry((current) => current + 1)}
        />
      </View>
    );
  }

  return (
    <View style={s.sectionWrap}>
      {myReview ? (
        <ReviewSummaryCard heading="Your Review" review={myReview} />
      ) : (
        <Button
          title="Rate & Review"
          variant="secondary"
          onPress={() => navigation.navigate('ReviewForm', { orderId })}
        />
      )}

      {counterpartReview ? (
        <ReviewSummaryCard
          heading={counterpartHeading}
          subtitle={`From ${counterpartReview.reviewerName || counterpartFallbackName}`}
          review={counterpartReview}
        />
      ) : (
        <Card style={s.pendingCard}>
          <View style={s.pendingRow}>
            <Ionicons name="star-outline" size={16} color={colors.textMuted} />
            <Text style={s.pendingText}>
              {counterpartFallbackName} hasn&apos;t submitted a review for this order yet.
            </Text>
          </View>
        </Card>
      )}
    </View>
  );
}

const s = StyleSheet.create({
  sectionWrap: {
    gap: spacing.md,
  },
  loadingWrap: {
    alignItems: 'center',
    padding: spacing.md,
  },
  errorWrap: {
    alignItems: 'center',
    gap: spacing.sm,
  },
  errorText: {
    color: colors.textMuted,
    fontSize: 13,
  },
  card: {
    gap: spacing.xs,
    padding: spacing.md,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    justifyContent: 'space-between',
    gap: spacing.sm,
  },
  headingCol: {
    flex: 1,
    gap: 2,
  },
  reviewerName: {
    ...text.caption,
    color: colors.textSecondary,
  },
  stars: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  ratingText: {
    fontSize: 12,
    fontWeight: '700',
    color: colors.text,
    marginLeft: spacing.xs,
  },
  comment: {
    color: colors.textSecondary,
    marginTop: spacing.xs,
  },
  pendingCard: {
    padding: spacing.md,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  pendingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  pendingText: {
    ...text.caption,
    color: colors.textMuted,
    flex: 1,
  },
});
