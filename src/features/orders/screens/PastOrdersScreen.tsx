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

import { EmptyState, ScreenContainer, StatusBadge, TopBar } from '../../../shared/components';
import type { Order, OrderRole, OrderStatus } from '../../../shared/types';
import { colors, radius, spacing, text } from '../../../theme';
import { getMyOrders } from '../services/ordersService';

const PAST_STATUSES: OrderStatus[] = [
  'Completed',
  'Returned',
  'Disputed',
  'Declined',
  'Cancelled',
  'Expired',
];

const FILTER_TABS: ('All' | OrderStatus)[] = ['All', ...PAST_STATUSES];

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function formatRange(start: string, end: string) {
  if (!start || !end) return '—';
  const [sy, sm, sd] = start.split('-').map(Number);
  const [ey, em, ed] = end.split('-').map(Number);
  const startLabel = `${MONTHS[(sm || 1) - 1]} ${sd}`;
  const endLabel = `${MONTHS[(em || 1) - 1]} ${ed}, ${ey}`;
  return sy === ey ? `${startLabel} – ${endLabel}` : `${startLabel}, ${sy} – ${endLabel}`;
}

export default function PastOrdersScreen({ navigation, route }: any) {
  const role: OrderRole = route?.params?.role === 'Lender' ? 'Lender' : 'Borrower';
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [selectedFilter, setSelectedFilter] = useState<'All' | OrderStatus>('All');

  const loadOrders = useCallback(
    async (isRefresh = false) => {
      if (isRefresh) {
        setRefreshing(true);
      } else {
        setLoading(true);
      }
      setError('');
      try {
        const all = await getMyOrders(role);
        const past = all.filter((o) => PAST_STATUSES.includes(o.status));
        setOrders(past);
      } catch {
        setError('Could not load your past orders. Please try again.');
      } finally {
        setLoading(false);
        setRefreshing(false);
      }
    },
    [role],
  );

  useFocusEffect(
    useCallback(() => {
      void loadOrders(false);
    }, [loadOrders]),
  );

  const filteredOrders = useMemo(() => {
    if (selectedFilter === 'All') return orders;
    return orders.filter((o) => o.status === selectedFilter);
  }, [orders, selectedFilter]);

  const renderOrder = ({ item }: { item: Order }) => {
    const subtitle =
      role === 'Lender' ? `to ${item.counterpart}` : `from ${item.counterpart}`;
    const metaLine =
      item.status === 'Declined' && item.declineReason
        ? `Declined · ${item.declineReason}`
        : formatRange(item.startDate, item.endDate);

    return (
      <Pressable
        style={s.card}
        onPress={() =>
          navigation.navigate('OrderDetail', {
            orderId: item.id,
            role,
          })
        }
        accessibilityRole="button"
        accessibilityLabel={`${item.listingTitle}, ${item.status}`}
      >
        <View style={s.iconWrap}>
          <Ionicons name="document-text-outline" size={22} color={colors.primary} />
        </View>

        <View style={s.info}>
          <Text style={s.title} numberOfLines={2}>
            {item.listingTitle}
          </Text>
          <Text style={s.counterpart} numberOfLines={1}>
            {subtitle}
          </Text>
          <Text style={s.dates} numberOfLines={2}>
            {metaLine}
          </Text>
        </View>

        <View style={s.right}>
          <StatusBadge status={item.status} />
          <Ionicons name="chevron-forward" size={16} color={colors.textMuted} />
        </View>
      </Pressable>
    );
  };

  return (
    <View style={s.root}>
      <TopBar
        title={role === 'Lender' ? 'Past Lending Orders' : 'Past Orders'}
        onBack={() => navigation.goBack()}
      />

      <ScreenContainer padded={false}>
        <View style={s.filterBar}>
          <ScrollView
            horizontal
            showsHorizontalScrollIndicator={false}
            contentContainerStyle={s.filterScroll}
          >
            {FILTER_TABS.map((tab) => {
              const active = selectedFilter === tab;
              return (
                <Pressable
                  key={tab}
                  style={[s.chip, active && s.chipActive]}
                  onPress={() => setSelectedFilter(tab)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: active }}
                >
                  <Text style={[s.chipText, active && s.chipTextActive]}>{tab}</Text>
                </Pressable>
              );
            })}
          </ScrollView>
        </View>

        {loading ? (
          <View style={s.center}>
            <ActivityIndicator color={colors.primary} size="large" />
          </View>
        ) : error ? (
          <View style={s.emptyWrap}>
            <EmptyState
              icon="alert-circle-outline"
              title="Past orders unavailable"
              message={error}
              actionLabel="Try Again"
              onAction={() => loadOrders(false)}
            />
          </View>
        ) : (
          <FlatList
            data={filteredOrders}
            keyExtractor={(item) => item.id}
            renderItem={renderOrder}
            contentContainerStyle={
              filteredOrders.length === 0 ? s.emptyList : s.list
            }
            showsVerticalScrollIndicator={false}
            refreshControl={
              <RefreshControl
                refreshing={refreshing}
                onRefresh={() => loadOrders(true)}
                colors={[colors.primary]}
                tintColor={colors.primary}
              />
            }
            ListHeaderComponent={
              filteredOrders.length > 0 ? (
                <Text style={s.countSummary}>
                  Showing {filteredOrders.length}{' '}
                  {filteredOrders.length === 1 ? 'order' : 'orders'}
                </Text>
              ) : undefined
            }
            ListEmptyComponent={
              <EmptyState
                icon="time-outline"
                title={
                  selectedFilter === 'All'
                    ? 'No past orders yet'
                    : `No ${selectedFilter.toLowerCase()} orders`
                }
                message={
                  selectedFilter === 'All'
                    ? 'Completed, returned, disputed, declined, and cancelled orders will appear here.'
                    : 'Try selecting another status filter above.'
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
  filterBar: {
    backgroundColor: colors.white,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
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
    gap: spacing.sm,
  },
  emptyList: {
    flexGrow: 1,
    justifyContent: 'center',
    padding: spacing.lg,
  },
  countSummary: {
    ...text.caption,
    color: colors.textSecondary,
    marginBottom: spacing.xs,
  },
  card: {
    minHeight: 68,
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.md,
    flexDirection: 'row',
    alignItems: 'center',
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: radius.input,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.sm,
  },
  info: {
    flex: 1,
    paddingRight: spacing.xs,
    gap: 2,
  },
  title: {
    color: colors.text,
    fontSize: 12,
    fontWeight: '700',
  },
  counterpart: {
    color: colors.textSecondary,
    fontSize: 10,
  },
  dates: {
    color: colors.primaryDark,
    fontSize: 10,
  },
  right: {
    alignItems: 'flex-end',
    justifyContent: 'space-between',
    alignSelf: 'stretch',
    marginLeft: spacing.xs,
  },
});
