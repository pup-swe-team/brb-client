import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { Button, ConfirmModal, ScreenContainer, TopBar } from '../../../shared/components';
import { colors, radius, shadow, spacing, text } from '../../../theme';
import {
  AppNotification,
  clearAllNotifications,
  getNotifications,
  markAsRead,
  markAsUnread,
  removeNotification,
} from '../services/notificationsService';

// CP-801 / FE-BUG-6003: Notifications Center with Clear all notifications & per-item kebab menu.

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function timeAgo(iso: string): string {
  const t = new Date(iso).getTime();
  if (Number.isNaN(t)) return '';
  const mins = Math.floor((Date.now() - t) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  const days = Math.floor(hrs / 24);
  if (days < 7) return `${days}d ago`;
  const d = new Date(t);
  return `${MONTHS[d.getMonth()]} ${d.getDate()}, ${d.getFullYear()}`;
}

function iconFor(type: string): keyof typeof Ionicons.glyphMap {
  if (type.includes('confirmed') || type.includes('completed')) return 'checkmark-circle-outline';
  if (type.includes('due') || type.includes('overdue')) return 'time-outline';
  if (type.includes('review')) return 'star-outline';
  if (type.includes('requested')) return 'mail-unread-outline';
  return 'notifications-outline';
}

export default function NotificationsScreen({ navigation }: any) {
  const [items, setItems] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [menuTarget, setMenuTarget] = useState<AppNotification | null>(null);
  const [clearConfirmVisible, setClearConfirmVisible] = useState(false);
  const [clearingAll, setClearingAll] = useState(false);

  const load = useCallback(async (mode: 'initial' | 'refresh' | 'silent') => {
    if (mode === 'initial') setLoading(true);
    if (mode === 'refresh') setRefreshing(true);
    try {
      setItems(await getNotifications());
      setError(null);
    } catch (e: any) {
      if (mode !== 'silent') setError(e?.message ?? 'Could not load notifications.');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useFocusEffect(
    useCallback(() => {
      load(items.length === 0 ? 'initial' : 'silent');
      // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [load]),
  );

  const unreadCount = items.filter((n) => !n.read).length;

  const onPressItem = async (n: AppNotification) => {
    setActionError(null);
    if (!n.read) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      markAsRead(n.id).catch((e: any) => {
        setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: false } : x)));
        setActionError(e?.message ?? 'Could not mark as read.');
      });
    }
    if (n.orderId) navigation.navigate('OrderDetail', { orderId: n.orderId, role: n.role });
  };

  const handleMarkAsRead = async (n: AppNotification) => {
    setMenuTarget(null);
    if (n.read) return;
    setActionError(null);
    setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
    try {
      await markAsRead(n.id);
    } catch (e: any) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: false } : x)));
      setActionError(e?.message ?? 'Could not mark notification as read.');
    }
  };

  const handleMarkAsUnread = async (n: AppNotification) => {
    setMenuTarget(null);
    if (!n.read) return;
    setActionError(null);
    setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: false } : x)));
    try {
      await markAsUnread(n.id);
    } catch (e: any) {
      setItems((prev) => prev.map((x) => (x.id === n.id ? { ...x, read: true } : x)));
      setActionError(e?.message ?? 'Could not mark notification as unread.');
    }
  };

  const handleRemoveNotification = async (n: AppNotification) => {
    setMenuTarget(null);
    setActionError(null);
    const previous = items;
    setItems((prev) => prev.filter((x) => x.id !== n.id));
    try {
      await removeNotification(n.id);
    } catch (e: any) {
      setItems(previous);
      setActionError(e?.message ?? 'Could not remove notification.');
    }
  };

  const handleConfirmClearAll = async () => {
    if (items.length === 0 || clearingAll) {
      setClearConfirmVisible(false);
      return;
    }
    setClearConfirmVisible(false);
    setClearingAll(true);
    setActionError(null);
    const previous = items;
    const ids = items.map((x) => x.id);
    setItems([]);
    try {
      await clearAllNotifications(ids);
    } catch (e: any) {
      setItems(previous);
      setActionError(e?.message ?? 'Could not clear notifications.');
    } finally {
      setClearingAll(false);
    }
  };

  const renderItem = ({ item }: { item: AppNotification }) => (
    <Pressable
      onPress={() => onPressItem(item)}
      style={[s.item, item.read ? s.itemRead : s.itemUnread]}
      accessibilityRole="button"
      accessibilityLabel={`${item.read ? '' : 'Unread. '}${item.title}. ${item.body}`}
    >
      <Ionicons
        name={iconFor(item.type)}
        size={18}
        color={item.read ? colors.textMuted : colors.primary}
        style={s.icon}
      />
      <View style={s.itemBody}>
        <Text style={[s.itemTitle, item.read && s.mutedText]} numberOfLines={1}>
          {item.title}
        </Text>
        <Text style={[s.itemText, item.read && s.mutedText]} numberOfLines={3}>
          {item.body}
        </Text>
        <Text style={s.itemTime}>{timeAgo(item.createdAt)}</Text>
      </View>

      <View style={s.itemRight}>
        {!item.read ? <View style={s.dot} accessibilityLabel="Unread" /> : null}
        <Pressable
          onPress={(e) => {
            e.stopPropagation?.();
            setMenuTarget(item);
          }}
          hitSlop={10}
          style={s.kebabButton}
          accessibilityRole="button"
          accessibilityLabel={`Notification options for ${item.title}`}
        >
          <Ionicons name="ellipsis-vertical" size={16} color={colors.textSecondary} />
        </Pressable>
      </View>
    </Pressable>
  );

  let content: React.ReactNode;
  if (loading) {
    content = (
      <View style={s.center}>
        <ActivityIndicator color={colors.primary} />
      </View>
    );
  } else if (error && items.length === 0) {
    content = (
      <View style={s.center}>
        <Text style={s.errorText}>{error}</Text>
        <Button title="Try again" variant="secondary" onPress={() => load('initial')} />
      </View>
    );
  } else {
    content = (
      <FlatList
        data={items}
        keyExtractor={(n) => n.id}
        renderItem={renderItem}
        showsVerticalScrollIndicator={false}
        contentContainerStyle={items.length === 0 ? s.emptyList : s.list}
        refreshControl={
          <RefreshControl refreshing={refreshing} onRefresh={() => load('refresh')} tintColor={colors.primary} />
        }
        ListHeaderComponent={
          items.length > 0 ? (
            <View style={s.headerRow}>
              <Text style={s.summary}>{unreadCount > 0 ? `${unreadCount} unread` : 'All caught up'}</Text>
              <Pressable
                onPress={() => setClearConfirmVisible(true)}
                disabled={items.length === 0 || clearingAll}
                hitSlop={8}
                accessibilityRole="button"
                accessibilityLabel="Clear all notifications"
              >
                <Text style={[s.clearAll, clearingAll && s.clearAllDisabled]}>
                  Clear all notifications
                </Text>
              </Pressable>
            </View>
          ) : undefined
        }
        ListFooterComponent={actionError ? <Text style={s.errorText}>{actionError}</Text> : undefined}
        ListEmptyComponent={
          <View style={s.center}>
            <Ionicons name="notifications-off-outline" size={32} color={colors.textMuted} />
            <Text style={s.emptyTitle}>No notifications yet</Text>
            <Text style={s.emptyText}>Updates about your orders and reviews will show up here.</Text>
          </View>
        }
      />
    );
  }

  return (
    <View style={s.root}>
      <TopBar title="Notifications" onBack={() => navigation.goBack()} />
      <ScreenContainer>
        <View style={s.body}>{content}</View>
      </ScreenContainer>

      <Modal
        visible={menuTarget !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setMenuTarget(null)}
      >
        <Pressable style={s.menuBackdrop} onPress={() => setMenuTarget(null)}>
          <Pressable style={s.menuCard} onPress={(e) => e.stopPropagation?.()}>
            <Text style={s.menuHeader} numberOfLines={1}>
              {menuTarget?.title || 'Notification Options'}
            </Text>

            <Pressable
              style={[s.menuOption, menuTarget?.read && s.menuOptionDisabled]}
              disabled={Boolean(menuTarget?.read)}
              onPress={() => menuTarget && handleMarkAsRead(menuTarget)}
              accessibilityRole="button"
              accessibilityLabel="Mark as Read"
            >
              <Ionicons
                name="checkmark-done-outline"
                size={18}
                color={menuTarget?.read ? colors.textMuted : colors.primary}
              />
              <Text style={[s.menuOptionText, menuTarget?.read && s.menuOptionTextDisabled]}>
                Mark as Read
              </Text>
            </Pressable>

            <Pressable
              style={[s.menuOption, !menuTarget?.read && s.menuOptionDisabled]}
              disabled={!menuTarget?.read}
              onPress={() => menuTarget && handleMarkAsUnread(menuTarget)}
              accessibilityRole="button"
              accessibilityLabel="Mark as Unread"
            >
              <Ionicons
                name="mail-unread-outline"
                size={18}
                color={!menuTarget?.read ? colors.textMuted : colors.primary}
              />
              <Text style={[s.menuOptionText, !menuTarget?.read && s.menuOptionTextDisabled]}>
                Mark as Unread
              </Text>
            </Pressable>

            <View style={s.menuDivider} />

            <Pressable
              style={s.menuOption}
              onPress={() => menuTarget && handleRemoveNotification(menuTarget)}
              accessibilityRole="button"
              accessibilityLabel="Remove Notification"
            >
              <Ionicons name="trash-outline" size={18} color={colors.error} />
              <Text style={[s.menuOptionText, s.menuRemoveText]}>
                Remove Notification
              </Text>
            </Pressable>

            <Pressable
              style={s.menuCancelButton}
              onPress={() => setMenuTarget(null)}
              accessibilityRole="button"
            >
              <Text style={s.menuCancelText}>Cancel</Text>
            </Pressable>
          </Pressable>
        </Pressable>
      </Modal>

      <ConfirmModal
        visible={clearConfirmVisible}
        title="Clear all notifications?"
        message="This will remove all notifications from your list."
        confirmLabel="Clear All"
        destructive
        onConfirm={handleConfirmClearAll}
        onCancel={() => setClearConfirmVisible(false)}
      />
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  body: { flex: 1 },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: spacing.sm, padding: spacing.lg },
  list: { paddingTop: spacing.md, paddingBottom: spacing.xxl, gap: spacing.sm },
  emptyList: { flexGrow: 1 },

  headerRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: spacing.xs },
  summary: { color: colors.textSecondary, fontSize: 11 },
  clearAll: { color: colors.error, fontSize: 11, fontWeight: '700' },
  clearAllDisabled: { color: colors.textMuted, fontWeight: '400' },

  item: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    borderWidth: 1,
    borderRadius: radius.card,
    padding: spacing.md,
  },
  itemUnread: { backgroundColor: colors.goldSoft, borderColor: colors.gold },
  itemRead: { backgroundColor: colors.white, borderColor: colors.border },
  icon: { marginTop: 2 },
  itemBody: { flex: 1, gap: 2 },
  itemTitle: { color: colors.text, fontSize: 12, fontWeight: '700' },
  itemText: { color: colors.text, fontSize: 10 },
  itemTime: { color: colors.textSecondary, fontSize: 8, marginTop: 2 },
  mutedText: { color: colors.textSecondary, fontWeight: '400' },
  itemRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
  kebabButton: {
    padding: 4,
    borderRadius: radius.button,
  },

  emptyTitle: { color: colors.text, fontSize: 12, fontWeight: '700' },
  emptyText: { color: colors.textSecondary, fontSize: 10, textAlign: 'center' },
  errorText: { color: colors.error, fontSize: 10, textAlign: 'center', marginTop: spacing.sm },

  menuBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  menuCard: {
    width: '100%',
    maxWidth: 360,
    backgroundColor: colors.white,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: 2,
    ...shadow.card,
  },
  menuHeader: {
    ...text.caption,
    fontWeight: '700',
    color: colors.textSecondary,
    paddingHorizontal: spacing.sm,
    paddingVertical: spacing.xs,
    marginBottom: spacing.xs,
  },
  menuOption: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.md,
    paddingHorizontal: spacing.sm,
    borderRadius: radius.button,
  },
  menuOptionDisabled: {
    opacity: 0.45,
  },
  menuOptionText: {
    ...text.body,
    fontWeight: '500',
    color: colors.text,
  },
  menuOptionTextDisabled: {
    color: colors.textMuted,
  },
  menuRemoveText: {
    color: colors.error,
    fontWeight: '600',
  },
  menuDivider: {
    height: 1,
    backgroundColor: colors.border,
    marginVertical: spacing.xs,
  },
  menuCancelButton: {
    marginTop: spacing.xs,
    paddingVertical: spacing.sm,
    alignItems: 'center',
    borderRadius: radius.button,
    backgroundColor: colors.bg,
  },
  menuCancelText: {
    ...text.caption,
    fontWeight: '600',
    color: colors.textSecondary,
  },
});
