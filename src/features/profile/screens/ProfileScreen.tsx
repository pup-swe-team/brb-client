import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { brandGradient, colors, fonts, radius, shadow, spacing } from '../../../theme';
import {
  ScreenContainer,
  AffiliationBadge,
  ConfirmModal,
  EmptyState,
  StatusBadge,
} from '../../../shared/components';
import type { Order, OrderStatus } from '../../../shared/types';
import { useVerificationGate } from '../../../shared/hooks/useVerificationGate';
import { getCurrentUser } from '../../auth/services/authService';
import type { AuthUser } from '../../auth/services/authService';
import { useVerificationStatus } from '../hooks/useVerificationStatus';
import { DashboardSwitch } from '../../dashboard/components/DashboardSwitch';
import { LenderDashboard } from '../../dashboard/components/LenderDashboard';
import { ReviewsSection } from '../../reviews/components/ReviewsSection';
import { RecentNotificationsPanel } from '../../dashboard/components/RecentNotificationsPanel';
import { OverdueIndicator } from '../../dashboard/components/OverdueIndicator';
import { BORROWING_LIMIT, getBorrowingLimit, getMyOrders } from '../../orders/services/ordersService';
import { applyForLenderRole, getLenderRoleStatus } from '../services/lenderRoleService';

// CP-201: Borrower dashboard sections, in display order (HTML 20).
const SECTIONS: { title: string; statuses: OrderStatus[] }[] = [
  { title: 'Requested', statuses: ['Requested'] },
  { title: 'Confirmed', statuses: ['Confirmed'] },
  { title: 'Active', statuses: ['Active'] },
  { title: 'Overdue', statuses: ['Overdue', 'Unreturned'] },
  {
    title: 'Past Orders',
    statuses: ['Completed', 'Declined', 'Expired', 'Cancelled', 'Returned', 'Disputed'],
  },
];

const MONTHS = [
  'Jan.', 'Feb.', 'Mar.', 'Apr.', 'May', 'June',
  'July', 'Aug.', 'Sept.', 'Oct.', 'Nov.', 'Dec.',
];

function parseDay(iso: string) {
  const [y, m, d] = iso.split('-').map(Number);
  return { y, m, d };
}

function formatDay(iso: string, withYear: boolean) {
  if (!iso) return '—'; // some dashboard payloads (e.g. pending requests) carry no dates
  const { y, m, d } = parseDay(iso);
  const base = `${MONTHS[m - 1]} ${d}`;
  return withYear ? `${base}, ${y}` : base;
}

function formatRange(start: string, end: string) {
  if (!start || !end) return '—';
  const sameYear = parseDay(start).y === parseDay(end).y;
  return `${formatDay(start, !sameYear)} – ${formatDay(end, true)}`;
}

// Whole days from today to the given yyyy-mm-dd date (negative when in the past).
function daysUntil(iso: string) {
  const { y, m, d } = parseDay(iso);
  const now = new Date();
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  return Math.round((Date.UTC(y, m - 1, d) - today) / 86400000);
}

function dayCount(n: number) {
  return `${n} ${n === 1 ? 'day' : 'days'}`;
}

function dateLine(order: Order) {
  switch (order.status) {
    case 'Active': {
      const left = daysUntil(order.endDate);
      const base = `Return: ${formatDay(order.endDate, true)}`;
      return left >= 0 ? `${base} · ${dayCount(left)} left` : base;
    }
    case 'Declined':
      return order.declineReason
        ? `Declined · ${order.declineReason}`
        : `Requested ${formatDay(order.startDate, true)}`;
    case 'Expired':
      return `Requested ${formatDay(order.startDate, true)}`;
    default:
      return formatRange(order.startDate, order.endDate);
  }
}

function overdueDetail(order: Order) {
  const late = Math.max(1, -daysUntil(order.endDate));
  return `Due ${formatDay(order.endDate, true)} · ${dayCount(late)} overdue`;
}

const PAST_ORDERS_PREVIEW_LIMIT = 3;

function SectionTitle({
  title,
  count,
  actionLabel,
  onAction,
}: {
  title: string;
  count: number;
  actionLabel?: string;
  onAction?: () => void;
}) {
  return (
    <View style={styles.sectionHeaderRow}>
      <View style={styles.sectionTitleGroup}>
        <Text style={styles.sectionTitle}>{title}</Text>

        <View style={styles.countBadge}>
          <Text style={styles.countText}>{count}</Text>
        </View>
      </View>

      {actionLabel && onAction ? (
        <Pressable
          onPress={onAction}
          hitSlop={8}
          accessibilityRole="button"
          accessibilityLabel={`${actionLabel} ${title}`}
        >
          <Text style={styles.viewAllText}>{actionLabel}</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

function BorrowedItemCard({
  order,
  onPress,
}: {
  order: Order;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={styles.itemCard}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${order.listingTitle}, ${order.status}`}
    >
      <View style={styles.itemIcon}>
        <Ionicons
          name="document-text-outline"
          size={22}
          color={colors.primary}
        />
      </View>

      <View style={styles.itemInfo}>
        <Text
          style={styles.itemTitle}
          numberOfLines={2}
        >
          {order.listingTitle}
        </Text>

        <Text
          style={styles.itemLender}
          numberOfLines={1}
        >
          from {order.counterpart}
        </Text>

        {order.status === 'Overdue' || order.status === 'Unreturned' ? (
          <OverdueIndicator
            status={order.status}
            detail={overdueDetail(order)}
          />
        ) : (
          <Text
            style={styles.itemDate}
            numberOfLines={2}
          >
            {dateLine(order)}
          </Text>
        )}
      </View>

      <View style={styles.itemRight}>
        <View style={styles.itemBadge}>
          <StatusBadge status={order.status} />
        </View>

        <Ionicons
          name="chevron-forward"
          size={16}
          color={colors.textMuted}
        />
      </View>
    </Pressable>
  );
}

export default function ProfileScreen({ navigation, route }: any) {
  const insets = useSafeAreaInsets();
  // CP-205: the "Can't revoke yet" sheet sends the user here with initialRole: 'Lender' (View My Lends).
  const [role, setRole] = useState<'Borrower' | 'Lender'>(
    route?.params?.initialRole === 'Lender' ? 'Lender' : 'Borrower',
  );

  // The Profile tab stays mounted, so apply a new initialRole param when it changes.
  // The param is cleared once applied, so later visits start from the user's own choice.
  const initialRole = route?.params?.initialRole;
  useFocusEffect(
    useCallback(() => {
      if (initialRole === 'Lender' || initialRole === 'Borrower') {
        setRole(initialRole);
        navigation.setParams({ initialRole: undefined });
      }
    }, [initialRole, navigation]),
  );

  // Real account details from GET /auth/me/ (BE-BUG-0002). The profile card
  // used to hardcode a placeholder synonym (always "Student"); now it renders
  // the caller's own name and affiliation from the backend.
  const [user, setUser] = useState<AuthUser | null>(null);

  // Refetched on focus so edits made in Edit Profile show up when returning.
  useFocusEffect(
    useCallback(() => {
      let active = true;
      getCurrentUser()
        .then((account) => {
          if (active) setUser(account);
        })
        .catch(() => {
          if (active) setUser(null);
        });
      return () => {
        active = false;
      };
    }, []),
  );

  // CP-201: the signed-in user's Borrower orders. null = not loaded yet.
  const [orders, setOrders] = useState<Order[] | null>(null);
  const [ordersError, setOrdersError] = useState('');

  const fetchOrders = useCallback(() => {
    let active = true;
    getMyOrders('Borrower')
      .then((loaded) => {
        if (active) {
          setOrders(loaded);
          setOrdersError('');
        }
      })
      .catch(() => {
        if (active) setOrdersError('We couldn’t load your orders. Please try again.');
      });
    return () => {
      active = false;
    };
  }, []);

  // Reloaded on focus so a cancelled order or a new request shows up on return.
  useFocusEffect(fetchOrders);

  const retryOrders = () => {
    setOrdersError('');
    setOrders(null);
    fetchOrders();
  };

  // CP-1003: Lender role application. null = status not known yet (card hidden).
  const [isLender, setIsLender] = useState<boolean | null>(null);
  const [applyOpen, setApplyOpen] = useState(false);
  const [applying, setApplying] = useState(false);
  const [applyError, setApplyError] = useState('');
  const [applyMessage, setApplyMessage] = useState('');

  useFocusEffect(
    useCallback(() => {
      let active = true;
      getLenderRoleStatus()
        .then(({ isLender: lender }) => {
          if (active) setIsLender(lender);
        })
        .catch(() => {
          if (active) setIsLender(null);
        });
      return () => {
        active = false;
      };
    }, []),
  );

  // The success message disappears on its own.
  useEffect(() => {
    if (!applyMessage) return;
    const timer = setTimeout(() => setApplyMessage(''), 4000);
    return () => clearTimeout(timer);
  }, [applyMessage]);

  const handleApply = async () => {
    setApplyOpen(false);
    setApplying(true);
    setApplyError('');
    try {
      await applyForLenderRole();
      setIsLender(true);
      setApplyMessage('You’re now a Lender. You can start posting items.');
      setRole('Lender');
    } catch {
      setApplyError('We couldn’t submit your application. Please try again.');
    } finally {
      setApplying(false);
    }
  };

  const displayName = user?.full_name ?? '';
  const initials =
    displayName
      .split(' ')
      .filter(Boolean)
      .slice(0, 2)
      .map((word) => word[0]?.toUpperCase())
      .join('') || 'BRB';

  // Real submission status from GET /identity/documents/list/, refetched on focus
  // so a submission made on VerifyIdentityScreen shows up right after returning.
  const { status: verificationStatus, refresh: refreshVerification } = useVerificationStatus();

  const { guard, gateModal } = useVerificationGate(verificationStatus);
  const isVerified = verificationStatus === 'Verified';
  const needsVerification =
    verificationStatus === 'Unverified' ||
    verificationStatus === 'Rejected';

  const [borrowingLimit, setBorrowingLimit] = useState<number>(BORROWING_LIMIT);
  const [refreshing, setRefreshing] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  const handleRefresh = useCallback(async () => {
    setRefreshing(true);
    setRefreshKey((k) => k + 1);
    try {
      const [account, lenderStatus, limit, loadedOrders] = await Promise.all([
        getCurrentUser().catch(() => null),
        getLenderRoleStatus().catch(() => null),
        getBorrowingLimit().catch(() => null),
        getMyOrders('Borrower').catch(() => null),
        refreshVerification(),
        // Keep spinner smoothly visible so users get clear animated refresh feedback (FE-BUG-6002)
        new Promise((resolve) => setTimeout(resolve, 450)),
      ]);
      if (account) setUser(account);
      if (lenderStatus) setIsLender(lenderStatus.isLender);
      if (limit && Number.isFinite(limit) && limit > 0) setBorrowingLimit(limit);
      if (loadedOrders) {
        setOrders(loadedOrders);
        setOrdersError('');
      }
    } finally {
      setRefreshing(false);
    }
  }, [refreshVerification]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      getBorrowingLimit()
        .then((limit) => {
          if (active && Number.isFinite(limit) && limit > 0) {
            setBorrowingLimit(limit);
          }
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, []),
  );

  // Backend limit (error code borrowing_limit_reached): dynamic admin-configured borrowing_limit.
  // Requested, Confirmed, Active and Overdue orders all count.
  const COUNTED_STATUSES = ['Requested', 'Confirmed', 'Active', 'Overdue'];
  const borrowingCount = (orders ?? []).filter(
    (order) => COUNTED_STATUSES.includes(order.status),
  ).length;
  const atLimit = borrowingCount >= borrowingLimit;
  const fillPercent = Math.min(100, (borrowingCount / borrowingLimit) * 100);

  return (
    // Full-bleed screen: the header handles the top inset and the tab bar
    // handles the bottom one, so ScreenContainer adds neither (nor padding).
    <ScreenContainer edges={[]} padded={false}>
      <View style={styles.screen}>
        {/* HEADER */}
        <View
          style={[
            styles.header,
            { paddingTop: insets.top + spacing.md },
          ]}
        >
          <Pressable
            style={styles.headerAction}
            onPress={handleRefresh}
            disabled={refreshing}
            accessibilityRole="button"
            accessibilityLabel="Refresh profile"
          >
            {refreshing ? (
              <ActivityIndicator size="small" color={colors.white} />
            ) : (
              <Ionicons
                name="refresh-outline"
                size={19}
                color={colors.white}
              />
            )}
          </Pressable>
          <Text style={styles.headerTitle}>
            My Profile
          </Text>
          <Pressable
            style={styles.headerAction}
            onPress={() => navigation.navigate('AccountSettings')}
            accessibilityRole="button"
            accessibilityLabel="Profile settings"
          >
            <Ionicons
              name="settings-outline"
              size={20}
              color={colors.white}
            />
          </Pressable>
        </View>

        <ScrollView
          showsVerticalScrollIndicator={false}
          contentContainerStyle={styles.scrollContent}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              colors={[colors.primary]}
              tintColor={colors.primary}
              progressBackgroundColor={colors.white}
            />
          }
        >
          {refreshing ? (
            <View style={styles.refreshBanner} accessibilityLiveRegion="polite">
              <ActivityIndicator size="small" color={colors.primary} />
              <Text style={styles.refreshBannerText}>Refreshing profile...</Text>
            </View>
          ) : null}
          {/* PROFILE INFORMATION */}
          <View style={styles.profileCard}>
            <View style={styles.avatar}>
              {user?.photo_url ? (
                <Image
                  source={{ uri: user.photo_url }}
                  style={styles.avatarImage}
                  resizeMode="cover"
                />
              ) : (
                <Text style={styles.avatarText}>{initials}</Text>
              )}
            </View>

            <View style={styles.profileInfo}>
              <Text style={styles.name}>
                {displayName}
              </Text>

              <View style={styles.verifiedRow}>
                {user?.affiliation ? (
                  <AffiliationBadge affiliation={user.affiliation} />
                ) : null}
                {isVerified ? (
                  <View style={styles.verifiedBadge}>
                    <Ionicons
                      name="checkmark-circle"
                      size={11}
                      color={colors.white}
                    />

                    <Text style={styles.verifiedText}>
                      Verified
                    </Text>
                  </View>
                ) : (
                  <View
                    style={[
                      styles.verifiedBadge,
                      { backgroundColor: colors.textMuted },
                    ]}
                  >
                    <Ionicons
                      name="alert-circle"
                      size={11}
                      color={colors.white}
                    />

                    <Text style={styles.verifiedText}>
                      {verificationStatus === 'Pending'
                        ? 'Under review'
                        : 'Not verified'}
                    </Text>
                  </View>
                )}
              </View>

              {(user?.street_address || user?.home_address) ? (
                <View style={styles.metaRow}>
                  <Ionicons name="location-outline" size={11} color={colors.textSecondary} />
                  <Text style={styles.metaText} numberOfLines={1}>
                    {user?.street_address || user?.home_address}
                  </Text>
                </View>
              ) : null}

              {user?.bio ? (
                <Text style={styles.bioText} numberOfLines={3}>
                  {user.bio}
                </Text>
              ) : null}
            </View>
          </View>

          {/* ROLE SWITCH (CP-203, Member A edits DashboardSwitch) */}
          <DashboardSwitch role={role} onChange={setRole} hasLenderRole={isLender === true} />

          {/* LENDER APPLICATION RESULT (CP-1003) */}
          {applyMessage ? (
            <View
              style={[styles.banner, { borderColor: colors.success }]}
              accessibilityRole="alert"
            >
              <Ionicons
                name="checkmark-circle-outline"
                size={16}
                color={colors.success}
              />
              <Text style={styles.bannerText}>{applyMessage}</Text>
            </View>
          ) : null}

          {applyError ? (
            <View
              style={[styles.banner, { borderColor: colors.error }]}
              accessibilityRole="alert"
            >
              <Ionicons
                name="alert-circle-outline"
                size={16}
                color={colors.error}
              />
              <Text style={styles.bannerText}>{applyError}</Text>
            </View>
          ) : null}

          {/* VERIFY IDENTITY */}
          {needsVerification && (
            <View style={styles.lenderCard}>
              <View style={styles.lenderIcon}>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={23}
                  color={colors.primary}
                />
              </View>

              <View style={styles.lenderInfo}>
                <Text style={styles.lenderTitle}>
                  {verificationStatus === 'Rejected'
                    ? 'Verification not approved'
                    : 'Verify your identity'}
                </Text>

                <Text style={styles.lenderDescription}>
                  {verificationStatus === 'Rejected'
                    ? 'Upload a new ID to try again'
                    : 'Upload your ID to unlock borrowing and lending'}
                </Text>
              </View>

              <Pressable
                style={styles.applyButton}
                onPress={() => navigation.navigate('VerifyIdentity')}
              >
                <Text style={styles.applyText}>
                  Verify Now
                </Text>
              </Pressable>
            </View>
          )}

          {/* BECOME A LENDER */}
          {role === 'Borrower' && isLender === false && (
            <View style={styles.lenderCard}>
              <View style={styles.lenderIcon}>
                <Ionicons
                  name="storefront-outline"
                  size={23}
                  color={colors.primary}
                />
              </View>

              <View style={styles.lenderInfo}>
                <Text style={styles.lenderTitle}>
                  Want to become a Lender?
                </Text>

                <Text style={styles.lenderDescription}>
                  Apply for a lender role to start
                  lending items to other students
                </Text>
              </View>

              <Pressable
                style={[styles.applyButton, applying && styles.applyButtonBusy]}
                onPress={() =>
                  guard(() => {
                    setApplyError('');
                    setApplyOpen(true);
                  })
                }
                disabled={applying}
                accessibilityRole="button"
                accessibilityState={{ busy: applying, disabled: applying }}
              >
                {applying ? (
                  <ActivityIndicator size="small" color={colors.white} />
                ) : (
                  <Text style={styles.applyText}>
                    Apply Now
                  </Text>
                )}
              </Pressable>
            </View>
          )}

          {/* LENDER DASHBOARD (CP-203, Member A edits LenderDashboard) */}
          {role === 'Lender' && (
            <LenderDashboard navigation={navigation} refreshKey={refreshKey} />
          )}

          {/* BORROWER DASHBOARD (CP-201, Danielo) */}
          {role === 'Borrower' && (
            <>
              {/* BORROWING PROGRESS */}
              {orders !== null && (
                <View style={styles.progressCard}>
                  <View style={styles.progressHeader}>
                    <Text style={styles.progressTitle}>
                      Borrowing {borrowingCount} of {borrowingLimit} items
                    </Text>

                    <Text style={styles.progressLabel}>
                      Active and pending
                    </Text>
                  </View>

                  <View style={styles.progressTrack}>
                    {atLimit ? (
                      <View
                        style={[
                          styles.progressFill,
                          {
                            width: `${fillPercent}%`,
                            backgroundColor: colors.error,
                          },
                        ]}
                      />
                    ) : (
                      <LinearGradient
                        colors={[...brandGradient]}
                        start={{ x: 0, y: 0.5 }}
                        end={{ x: 1, y: 0.5 }}
                        style={[
                          styles.progressFill,
                          {
                            width: `${fillPercent}%`,
                          },
                        ]}
                      />
                    )}
                  </View>

                  {atLimit && (
                    <View style={styles.limitRow}>
                      <Ionicons
                        name="alert-circle-outline"
                        size={12}
                        color={colors.error}
                      />

                      <Text style={styles.limitText}>
                        Limit reached
                      </Text>
                    </View>
                  )}
                </View>
              )}
            </>
          )}

          {/* RECENT NOTIFICATIONS (CP-202) */}
          <RecentNotificationsPanel navigation={navigation} refreshKey={refreshKey} />

          {role === 'Borrower' && (
            <>
              {ordersError ? (
                <EmptyState
                  icon="alert-circle-outline"
                  title="Orders unavailable"
                  message={ordersError}
                  actionLabel="Try Again"
                  onAction={retryOrders}
                />
              ) : orders === null ? (
                <ActivityIndicator
                  color={colors.primary}
                  style={styles.loader}
                />
              ) : (
                <>
                  {orders.length === 0 ? (
                    <EmptyState
                      icon="file-tray-outline"
                      title="No orders yet"
                      message="Items you request will show up here."
                      actionLabel="Browse Items"
                      onAction={() => navigation.navigate('Search')}
                    />
                  ) : null}

                  {SECTIONS.map(({ title, statuses }) => {
                    const isPastSection = title === 'Past Orders';
                    const group = orders.filter((order) =>
                      statuses.includes(order.status),
                    );
                    if (!isPastSection && group.length === 0) return null;

                    const displayedGroup = isPastSection
                      ? group.slice(0, PAST_ORDERS_PREVIEW_LIMIT)
                      : group;

                    return (
                      <View key={title} style={styles.section}>
                        <SectionTitle
                          title={title}
                          count={group.length}
                          actionLabel={isPastSection ? 'View All' : undefined}
                          onAction={
                            isPastSection
                              ? () => navigation.navigate('PastOrders', { role: 'Borrower' })
                              : undefined
                          }
                        />

                        {displayedGroup.length === 0 ? (
                          <View style={styles.emptyPastCard}>
                            <Text style={styles.emptyPastText}>No past orders yet.</Text>
                          </View>
                        ) : (
                          displayedGroup.map((order) => (
                            <BorrowedItemCard
                              key={order.id}
                              order={order}
                              onPress={() =>
                                navigation.navigate('OrderDetail', {
                                  orderId: order.id,
                                  role: 'Borrower',
                                })
                              }
                            />
                          ))
                        )}
                      </View>
                    );
                  })}
                </>
              )}
            </>
          )}

          {/* REVIEWS (CP-601, Izzy edits ReviewsSection) */}
          <ReviewsSection
            role={role}
            previewLimit={3}
            refreshKey={refreshKey}
            onViewAll={() => navigation.navigate('AllReviews', { role })}
          />

          <View style={styles.bottomSpace} />
        </ScrollView>

        {gateModal}

        <ConfirmModal
          visible={applyOpen}
          title="Apply for Lender role?"
          message="You’ll be able to post items and lend them to other Iskolars. You can still borrow as usual."
          confirmLabel="Apply"
          onConfirm={handleApply}
          onCancel={() => setApplyOpen(false)}
        />
      </View>
    </ScreenContainer>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: colors.bg,
  },

  /* HEADER */
  header: {
    width: '100%',
    backgroundColor: colors.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: spacing.lg,
    paddingBottom: spacing.md,
  },

  headerSpacer: {
    width: 32,
  },

  headerAction: {
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },

  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontFamily: fonts.heading,
    color: colors.white,
    fontSize: 18,
    fontWeight: '700',
  },

  scrollContent: {
    width: '100%',
    paddingBottom: spacing.lg,
  },

  /* PROFILE */
  profileCard: {
    backgroundColor: colors.white,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: spacing.lg,
    paddingVertical: spacing.lg,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },

  avatar: {
    width: 55,
    height: 55,
    borderRadius: 28,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.md,
    overflow: 'hidden',
  },

  avatarImage: {
    width: 55,
    height: 55,
    borderRadius: 28,
  },

  avatarText: {
    fontFamily: fonts.heading,
    color: colors.white,
    fontSize: 20,
    fontWeight: '700',
  },

  metaRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    marginTop: 3,
  },

  metaText: {
    fontFamily: fonts.body,
    color: colors.textSecondary,
    fontSize: 11,
    flexShrink: 1,
  },

  bioText: {
    fontFamily: fonts.body,
    color: colors.text,
    fontSize: 11,
    marginTop: 4,
    lineHeight: 15,
  },

  profileInfo: {
    flex: 1,
  },

  name: {
    fontFamily: fonts.heading,
    color: colors.text,
    fontSize: 14,
    fontWeight: '700',
    marginBottom: 4,
  },

  verifiedRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.sm - 2,
    marginBottom: 3,
  },

  verifiedBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
    backgroundColor: colors.success,
    borderRadius: radius.pill,
    paddingHorizontal: 8,
    paddingVertical: 2,
  },

  verifiedText: {
    fontFamily: fonts.bold,
    color: colors.white,
    fontSize: 9,
    fontWeight: '700',
  },

  /* LENDER / VERIFY CARD */
  lenderCard: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    backgroundColor: '#FFF5F7',
    borderWidth: 1,
    borderColor: colors.crimson100,
    borderRadius: radius.card,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
  },

  lenderIcon: {
    width: 43,
    height: 43,
    borderRadius: radius.input,
    backgroundColor: colors.errorSoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },

  lenderInfo: {
    flex: 1,
    paddingRight: spacing.sm,
  },

  lenderTitle: {
    fontFamily: fonts.heading,
    color: colors.primary,
    fontSize: 12,
    fontWeight: '700',
    marginBottom: 3,
  },

  lenderDescription: {
    fontFamily: fonts.body,
    color: colors.textSecondary,
    fontSize: 10,
    lineHeight: 14,
  },

  applyButton: {
    backgroundColor: colors.secondary,
    borderRadius: radius.button,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    justifyContent: 'center',
    alignItems: 'center',
  },

  applyButtonBusy: {
    opacity: 0.7,
  },

  applyText: {
    fontFamily: fonts.bold,
    color: colors.white,
    fontSize: 10,
    fontWeight: '700',
  },

  /* PROGRESS */
  progressCard: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.lg,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.md,
    ...shadow.card,
  },

  progressHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },

  progressTitle: {
    fontFamily: fonts.heading,
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },

  progressLabel: {
    fontFamily: fonts.medium,
    color: colors.textSecondary,
    fontSize: 10,
  },

  progressTrack: {
    width: '100%',
    height: 7,
    backgroundColor: colors.primarySoft,
    borderRadius: radius.pill,
    overflow: 'hidden',
  },

  progressFill: {
    height: '100%',
    borderRadius: radius.pill,
  },

  limitRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
    marginTop: spacing.sm,
  },

  limitText: {
    fontFamily: fonts.bold,
    color: colors.error,
    fontSize: 10,
    fontWeight: '700',
  },

  /* APPLY RESULT BANNER */
  banner: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },

  bannerText: {
    flex: 1,
    fontFamily: fonts.body,
    color: colors.text,
    fontSize: 11,
    lineHeight: 15,
  },

  loader: {
    marginTop: spacing.xxl,
  },

  /* SECTIONS */
  refreshBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  refreshBannerText: {
    fontFamily: fonts.semiBold,
    color: colors.primary,
    fontSize: 11,
    fontWeight: '600',
  },
  section: {
    marginHorizontal: spacing.lg,
    marginBottom: spacing.md,
  },

  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: spacing.sm,
  },

  sectionTitleGroup: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },

  viewAllText: {
    fontFamily: fonts.semiBold,
    color: colors.link,
    fontSize: 12,
    fontWeight: '600',
  },

  emptyPastCard: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.md,
    alignItems: 'center',
  },

  emptyPastText: {
    fontFamily: fonts.body,
    color: colors.textMuted,
    fontSize: 11,
  },

  sectionTitle: {
    fontFamily: fonts.heading,
    color: colors.text,
    fontSize: 13,
    fontWeight: '700',
  },

  countBadge: {
    minWidth: 20,
    height: 18,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 6,
  },

  countText: {
    fontFamily: fonts.bold,
    color: colors.secondary,
    fontSize: 10,
    fontWeight: '700',
  },

  /* ITEM CARD */
  itemCard: {
    minHeight: 68,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.sm + 2,
    flexDirection: 'row',
    alignItems: 'center',
    marginBottom: spacing.sm,
    ...shadow.card,
  },

  itemIcon: {
    width: 45,
    height: 45,
    borderRadius: radius.input,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },

  itemInfo: {
    flex: 1,
    paddingRight: spacing.xs,
  },

  itemTitle: {
    fontFamily: fonts.bold,
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
    lineHeight: 16,
    marginBottom: 2,
  },

  itemLender: {
    fontFamily: fonts.body,
    color: colors.textSecondary,
    fontSize: 10,
    marginBottom: 2,
  },

  itemDate: {
    fontFamily: fonts.medium,
    color: colors.textStrong,
    fontSize: 10,
    lineHeight: 13,
  },

  itemRight: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
    paddingVertical: 1,
    marginLeft: spacing.xs,
  },

  itemBadge: {
    alignItems: 'flex-end',
  },

  bottomSpace: {
    height: spacing.xxl,
  },
});