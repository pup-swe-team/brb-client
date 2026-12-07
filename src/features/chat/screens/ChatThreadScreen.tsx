
 // OWNER: Izzy | CP-701, CP-702
// One-to-one conversation thread with messaging and user blocking.

import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useFocusEffect } from '@react-navigation/native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import { colors, radius, shadow, spacing, text } from '../../../theme';
import { Button, TopBar } from '../../../shared/components';
import { AffiliationBadge } from '../../../shared/components/VerifiedLabel';
import { extractApiError, USE_MOCK } from '../../../services/http';
import { getCurrentUser } from '../../auth/services/authService';
import { ReportSheet } from '../../reports/components/ReportSheet';
import { ChatMessage } from '../services/chatTypes';
import {
  blockUser,
  deleteConversation,
  getBlockStatus,
  getConversation,
  getMessages,
  markConversationRead,
  sendMessage,
  startConversation,
  unblockUser,
} from '../services/chatService';
import BlockUserModal from '../components/BlockUserModal';

const QUICK_REPLIES = [
  'Is this still available?',
  'When can we meet?',
  'Thank you!',
];

function formatMessageTime(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return '';

  return date.toLocaleTimeString([], {
    hour: 'numeric',
    minute: '2-digit',
  });
}

export default function ChatThreadScreen({ navigation, route }: any) {
  const {
    conversationId: initialConversationId,
    recipientName = 'Conversation',
    recipientId = '',
    recipientAffiliation: initialRecipientAffiliation,
    recipientAvatar: initialRecipientAvatar,
    listingId,
    orderId,
    listingTitle,
  } = route?.params || {};

  const [activeConversationId, setActiveConversationId] = useState<string | undefined>(
    initialConversationId,
  );
  const [resolvedRecipientId, setResolvedRecipientId] = useState<string>(recipientId);
  const [resolvedRecipientName, setResolvedRecipientName] = useState<string>(recipientName);
  const [resolvedRecipientAffiliation, setResolvedRecipientAffiliation] = useState<string | undefined>(
    initialRecipientAffiliation,
  );
  const [resolvedRecipientAvatar, setResolvedRecipientAvatar] = useState<string | undefined>(
    initialRecipientAvatar,
  );
  const insets = useSafeAreaInsets();
  const flatListRef = useRef<FlatList<ChatMessage>>(null);
  const [canBlock, setCanBlock] = useState(true);
  const [blockDisabledReason, setBlockDisabledReason] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [inputText, setInputText] = useState('');
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [blocking, setBlocking] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [isBlocked, setIsBlocked] = useState(false);
  const [blockedByMe, setBlockedByMe] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);
  const [blockModalVisible, setBlockModalVisible] = useState(false);
  const [clearModalVisible, setClearModalVisible] = useState(false);
  const [reportModalVisible, setReportModalVisible] = useState(false);
  const [errorOverlay, setErrorOverlay] = useState<{ title: string; message: string } | null>(null);
  const [keyboardVisible, setKeyboardVisible] = useState(false);
  const hasFocusedOnceRef = useRef(false);

  useEffect(() => {
    const showSub = Keyboard.addListener('keyboardDidShow', () => setKeyboardVisible(true));
    const hideSub = Keyboard.addListener('keyboardDidHide', () => setKeyboardVisible(false));
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const showErrorOverlay = (title: string, message: string) => {
    setBlockModalVisible(false);
    setClearModalVisible(false);
    setMenuVisible(false);
    setErrorOverlay({ title, message });
  };

  useEffect(() => {
    let active = true;

    const loadConversation = async () => {
      try {
        if (!USE_MOCK) {
          getCurrentUser()
            .then((user) => {
              if (active && user?.id != null) {
                setCurrentUserId(String(user.id));
              }
            })
            .catch(() => {});
        }

        let convId = initialConversationId as string | undefined;
        let targetRecipientId = recipientId as string;
        let startedBlocked = false;
        let startedBlockedByMe = false;

        if (!convId) {
          const started = await startConversation({
            participantId: targetRecipientId || undefined,
            participantName: recipientName,
            listingId,
            listingTitle,
            orderId,
          });
          convId = started.id;
          startedBlocked = Boolean(started.isBlocked);
          startedBlockedByMe = Boolean(started.blockedByMe);
          if (!targetRecipientId && started.participantId) {
            targetRecipientId = started.participantId;
          }
          if (active) {
            setActiveConversationId(convId);
            if (targetRecipientId) {
              setResolvedRecipientId(targetRecipientId);
            }
            if (started.participantName) {
              setResolvedRecipientName(started.participantName);
            }
            if (started.participantAffiliation) {
              setResolvedRecipientAffiliation(started.participantAffiliation);
            }
            if (started.participantAvatar) {
              setResolvedRecipientAvatar(started.participantAvatar);
            }
            if (typeof started.canBlock === 'boolean') {
              setCanBlock(started.canBlock);
              setBlockDisabledReason(started.blockDisabledReason || null);
            }
          }
        }

        const [messageData, blockStatus, conversationMeta] = await Promise.all([
          getMessages(convId, { markRead: true }),
          targetRecipientId
            ? getBlockStatus(targetRecipientId)
            : Promise.resolve({ isBlocked: false, blockedByMe: false }),
          initialConversationId
            ? getConversation(convId).catch(() => null)
            : Promise.resolve(null),
        ]);

        if (active) {
          setMessages(messageData);
          const resolvedBlockedByMe = Boolean(
            blockStatus.blockedByMe ||
              startedBlockedByMe ||
              conversationMeta?.blockedByMe,
          );
          const resolvedBlocked = Boolean(
            blockStatus.isBlocked ||
              startedBlocked ||
              conversationMeta?.isBlocked ||
              resolvedBlockedByMe,
          );
          setIsBlocked(resolvedBlocked);
          setBlockedByMe(resolvedBlockedByMe);
          if (conversationMeta?.participantName) {
            setResolvedRecipientName(conversationMeta.participantName);
          }
          if (conversationMeta?.participantAffiliation) {
            setResolvedRecipientAffiliation(conversationMeta.participantAffiliation);
          }
          if (conversationMeta?.participantAvatar) {
            setResolvedRecipientAvatar(conversationMeta.participantAvatar);
          }
          if (typeof conversationMeta?.canBlock === 'boolean') {
            setCanBlock(conversationMeta.canBlock);
            setBlockDisabledReason(conversationMeta.blockDisabledReason || null);
          }
        }
      } catch (error) {
        console.warn('[ChatThread] Failed to load conversation:', error);
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    };

    loadConversation();

    return () => {
      active = false;
    };
  }, [initialConversationId, recipientId, recipientName, listingId, listingTitle, orderId]);

  const handleSend = async () => {
    const messageText = inputText.trim();

    if (!messageText || sending || isBlocked || blocking) return;

    setSending(true);

    try {
      let convId = activeConversationId;
      if (!convId) {
        const started = await startConversation({
          participantId: resolvedRecipientId || undefined,
          participantName: recipientName,
          listingId,
          listingTitle,
          orderId,
        });
        convId = started.id;
        setActiveConversationId(convId);
        if (!resolvedRecipientId && started.participantId) {
          setResolvedRecipientId(started.participantId);
        }
      }

      const sent = await sendMessage(convId, messageText);

      setMessages((previous) =>
        previous.some((m) => m.id === sent.id) ? previous : [...previous, sent],
      );
      setInputText('');
      requestAnimationFrame(() => {
        flatListRef.current?.scrollToEnd({ animated: true });
      });
    } catch (error) {
      console.warn('[ChatThread] Failed to send message:', error);
      showErrorOverlay(
        'Message Not Sent',
        extractApiError(error) || 'Please try again.',
      );
    } finally {
      setSending(false);
    }
  };

  const handleConfirmBlock = async () => {
    if (!resolvedRecipientId || blocking) return;

    setBlocking(true);

    try {
      await blockUser(resolvedRecipientId);
      setIsBlocked(true);
      setBlockedByMe(true);
      setBlockModalVisible(false);
    } catch (error) {
      console.warn('[ChatThread] Failed to block user:', error);
      showErrorOverlay(
        'Unable to Block User',
        extractApiError(error) || 'Please try again.',
      );
    } finally {
      setBlocking(false);
    }
  };

  const handleUnblock = async () => {
    if (!resolvedRecipientId || blocking || !blockedByMe) return;

    setBlocking(true);

    try {
      await unblockUser(resolvedRecipientId);
      setIsBlocked(false);
      setBlockedByMe(false);
      setMenuVisible(false);
    } catch (error) {
      console.warn('[ChatThread] Failed to unblock user:', error);
      showErrorOverlay(
        'Unable to Unblock User',
        extractApiError(error) || 'Please try again.',
      );
    } finally {
      setBlocking(false);
    }
  };

  const handleMenuAction = (action: string) => {
    setMenuVisible(false);

    if (action === 'block') {
      if (!isBlocked) {
        setBlockModalVisible(true);
      }
      return;
    }

    if (action === 'unblock') {
      if (blockedByMe) {
        handleUnblock();
      }
      return;
    }

    if (action === 'profile') {
      if (!resolvedRecipientId) {
        showErrorOverlay('Profile Unavailable', 'User details are still loading.');
        return;
      }
      navigation.navigate('LenderProfile', {
        lenderId: resolvedRecipientId,
        fallbackProfile: {
          fullName: resolvedRecipientName,
          affiliation: resolvedRecipientAffiliation,
          photoUrl: resolvedRecipientAvatar,
        },
      });
      return;
    }

    if (action === 'clear') {
      setClearModalVisible(true);
      return;
    }

    if (action === 'report') {
      if (!resolvedRecipientId) {
        showErrorOverlay('Report Unavailable', 'User details are still loading.');
        return;
      }
      setReportModalVisible(true);
    }
  };

  useFocusEffect(
    useCallback(() => {
      if (!hasFocusedOnceRef.current) {
        hasFocusedOnceRef.current = true;
        return;
      }
      if (activeConversationId) {
        markConversationRead(activeConversationId);
      }
    }, [activeConversationId]),
  );

  const handleConfirmClear = async () => {
    if (clearing) return;

    if (!activeConversationId) {
      setMessages([]);
      setClearModalVisible(false);
      return;
    }

    setClearing(true);
    try {
      await deleteConversation(activeConversationId);
      setClearModalVisible(false);
      setMessages([]);
      navigation.goBack();
    } catch (error) {
      console.warn('[ChatThread] Failed to clear chat history:', error);
      showErrorOverlay(
        'Unable to Clear Chat',
        extractApiError(error) || 'Please try again.',
      );
    } finally {
      setClearing(false);
    }
  };

  const renderMessage = ({ item }: { item: ChatMessage }) => {
    const isMe =
      Boolean(item.isMine) ||
      item.senderId === 'me' ||
      item.senderName === 'You' ||
      (currentUserId !== null && item.senderId === currentUserId);

    return (
      <View
        style={[
          styles.messageWrapper,
          isMe ? styles.messageWrapperMe : styles.messageWrapperThem,
        ]}
      >
        <View
          style={[
            styles.bubble,
            isMe ? styles.bubbleMe : styles.bubbleThem,
          ]}
        >
          <Text
            style={[
              styles.messageText,
              isMe ? styles.messageTextMe : styles.messageTextThem,
            ]}
          >
            {item.text}
          </Text>
        </View>

        <Text
          style={[
            styles.messageTime,
            isMe ? styles.messageTimeMe : styles.messageTimeThem,
          ]}
        >
          {formatMessageTime(item.createdAt)}
        </Text>
      </View>
    );
  };

  const androidFallbackBottom =
    Platform.OS === 'android' && insets.bottom === 0 ? spacing.lg : spacing.sm;

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      enabled={Platform.OS === 'ios' || keyboardVisible}
    >
      <TopBar
        title={resolvedRecipientName}
        titleAccessory={
          resolvedRecipientAffiliation ? (
            <AffiliationBadge affiliation={resolvedRecipientAffiliation} compact />
          ) : undefined
        }
        onBack={() => navigation.goBack()}
        rightAction={
          <Pressable
            onPress={() => setMenuVisible((previous) => !previous)}
            hitSlop={spacing.sm}
            accessibilityRole="button"
            accessibilityLabel="Chat options"
          >
            <Ionicons
              name="ellipsis-vertical"
              size={20}
              color={colors.white}
            />
          </Pressable>
        }
      />

      {menuVisible ? (
        <>
          <Pressable
            style={styles.menuBackdrop}
            onPress={() => setMenuVisible(false)}
          />

          <View style={styles.menu}>
            <Text style={styles.menuHeading}>USER ACTIONS</Text>
            <View style={styles.menuSubtitleRow}>
              <Text style={styles.menuSubtitle}>{resolvedRecipientName}</Text>
              {resolvedRecipientAffiliation ? (
                <AffiliationBadge affiliation={resolvedRecipientAffiliation} compact />
              ) : null}
            </View>

            <Pressable
              style={styles.menuItem}
              onPress={() => handleMenuAction('profile')}
            >
              <Ionicons
                name="person-outline"
                size={16}
                color={colors.textMuted}
              />
              <Text style={styles.menuText}>View Profile</Text>
            </Pressable>

            <Pressable
              style={styles.menuItem}
              onPress={() => handleMenuAction('clear')}
            >
              <Ionicons
                name="trash-outline"
                size={16}
                color={colors.textMuted}
              />
              <Text style={styles.menuText}>Clear Chat History</Text>
            </Pressable>

            <Pressable
              style={styles.menuItem}
              onPress={() => handleMenuAction('report')}
            >
              <Ionicons
                name="flag-outline"
                size={16}
                color={colors.warning}
              />
              <Text style={styles.menuText}>Report User</Text>
            </Pressable>

            {!isBlocked || blockedByMe ? (
              <Pressable
                style={[
                  styles.menuItem,
                  !isBlocked && !canBlock && styles.menuItemDisabled,
                ]}
                onPress={() => handleMenuAction(blockedByMe ? 'unblock' : 'block')}
                disabled={blocking || (!isBlocked && !canBlock)}
              >
                <Ionicons
                  name={blockedByMe ? 'lock-open-outline' : 'ban-outline'}
                  size={16}
                  color={!isBlocked && !canBlock ? colors.textMuted : colors.error}
                />
                <Text
                  style={[
                    styles.blockMenuText,
                    !isBlocked && !canBlock && styles.menuTextMuted,
                  ]}
                >
                  {blockedByMe ? 'Unblock User' : 'Block User'}
                </Text>
                <Ionicons
                  name="chevron-forward"
                  size={14}
                  color={!isBlocked && !canBlock ? colors.textMuted : colors.error}
                />
              </Pressable>
            ) : null}
            {!isBlocked && !canBlock && blockDisabledReason ? (
              <Text style={styles.blockDisabledHint}>{blockDisabledReason}</Text>
            ) : null}
          </View>
        </>
      ) : null}

      <View style={styles.content}>
        {listingTitle ? (
          <View style={styles.listingCard}>
            <View style={styles.listingIcon}>
              <Ionicons
                name="pricetag-outline"
                size={20}
                color={colors.primary}
              />
            </View>

            <View style={styles.listingInfo}>
              <Text style={styles.listingLabel}>Conversation about</Text>
              <Text style={styles.listingTitle} numberOfLines={1}>
                {listingTitle}
              </Text>
            </View>
          </View>
        ) : null}

        {isBlocked ? (
          <View style={styles.blockedBanner}>
            <Ionicons
              name="ban-outline"
              size={18}
              color={colors.error}
            />

            <Text style={styles.blockedText}>
              {blockedByMe
                ? 'You have blocked this user.'
                : 'You have been blocked by this user.'}
            </Text>

            {blockedByMe ? (
              <Pressable onPress={handleUnblock} disabled={blocking}>
                <Text style={styles.unblockText}>
                  {blocking ? 'Please wait...' : 'Unblock'}
                </Text>
              </Pressable>
            ) : null}
          </View>
        ) : null}

        {loading ? (
          <ActivityIndicator
            color={colors.primary}
            style={styles.loader}
          />
        ) : (
          <FlatList
            ref={flatListRef}
            style={styles.flatList}
            data={messages}
            keyExtractor={(item) => item.id}
            renderItem={renderMessage}
            contentContainerStyle={[
              styles.messageList,
              messages.length === 0 && styles.messageListEmpty,
              isBlocked && { paddingBottom: Math.max(insets.bottom, spacing.lg) },
            ]}
            showsVerticalScrollIndicator
            keyboardShouldPersistTaps="handled"
            onContentSizeChange={() => {
              if (messages.length > 0) {
                flatListRef.current?.scrollToEnd({ animated: false });
              }
            }}
            onLayout={() => {
              if (messages.length > 0) {
                flatListRef.current?.scrollToEnd({ animated: false });
              }
            }}
            ListEmptyComponent={
              <View style={styles.emptyMessages}>
                <Ionicons
                  name="chatbubble-ellipses-outline"
                  size={32}
                  color={colors.textMuted}
                />
                <Text style={styles.emptyText}>
                  Start your conversation
                </Text>
              </View>
            }
          />
        )}
      </View>

      {!isBlocked ? (
        <SafeAreaView edges={['bottom']} style={styles.composerSafeArea}>
          <View
            style={[
              styles.composer,
              { paddingBottom: keyboardVisible ? spacing.sm : androidFallbackBottom },
            ]}
          >
            {!inputText.trim() ? (
              <ScrollView
                horizontal
                showsHorizontalScrollIndicator={false}
                keyboardShouldPersistTaps="handled"
                contentContainerStyle={styles.quickReplies}
              >
                {QUICK_REPLIES.map((reply) => (
                  <Pressable
                    key={reply}
                    style={styles.quickReply}
                    onPress={() => setInputText(reply)}
                  >
                    <Text style={styles.quickReplyText}>{reply}</Text>
                  </Pressable>
                ))}
              </ScrollView>
            ) : null}

            <View style={styles.inputRow}>
              <TextInput
                style={styles.input}
                value={inputText}
                onChangeText={setInputText}
                placeholder="Type a message..."
                placeholderTextColor={colors.textMuted}
                multiline
                editable={!sending && !blocking}
              />

              <Pressable
                style={[
                  styles.sendButton,
                  (!inputText.trim() || sending) && styles.sendButtonDisabled,
                ]}
                onPress={handleSend}
                disabled={!inputText.trim() || sending || blocking}
                accessibilityRole="button"
                accessibilityLabel="Send message"
              >
                {sending ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Ionicons
                    name="send"
                    size={18}
                    color={colors.white}
                  />
                )}
              </Pressable>
            </View>
          </View>
        </SafeAreaView>
      ) : (
        <SafeAreaView edges={['bottom']} />
      )}

      <BlockUserModal
        visible={blockModalVisible}
        userName={resolvedRecipientName}
        loading={blocking}
        onConfirm={handleConfirmBlock}
        onCancel={() => setBlockModalVisible(false)}
      />

      <Modal
        visible={clearModalVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!clearing) setClearModalVisible(false);
        }}
      >
        <View style={styles.clearOverlay}>
          <View style={styles.clearModalCard}>
            <View style={styles.clearIconCircle}>
              <Ionicons
                name="trash-outline"
                size={spacing.xl}
                color={colors.warning}
              />
            </View>

            <Text style={styles.clearModalTitle}>Clear chat history?</Text>

            <Text style={styles.clearModalMessage}>
              This conversation will be removed from your inbox. Threads linked to an
              open report, disputed order, or unreturned case remain retained for
              administrative review.
            </Text>

            <View style={styles.clearModalActions}>
              <View style={styles.clearModalButtonWrap}>
                <Button
                  title="Cancel"
                  variant="secondary"
                  onPress={() => setClearModalVisible(false)}
                  disabled={clearing}
                  compact
                />
              </View>
              <View style={styles.clearModalButtonWrap}>
                <Button
                  title="Clear"
                  variant="destructive"
                  onPress={handleConfirmClear}
                  loading={clearing}
                  compact
                />
              </View>
            </View>
          </View>
        </View>
      </Modal>

      <ReportSheet
        visible={reportModalVisible}
        targetType="user"
        targetId={resolvedRecipientId}
        onClose={() => setReportModalVisible(false)}
      />

      <Modal
        visible={errorOverlay !== null}
        transparent
        animationType="fade"
        onRequestClose={() => setErrorOverlay(null)}
      >
        <View style={styles.clearOverlay}>
          <View style={styles.clearModalCard}>
            <View style={styles.errorIconCircle}>
              <Ionicons
                name="alert-circle-outline"
                size={spacing.xl}
                color={colors.error}
              />
            </View>

            <Text style={styles.clearModalTitle}>
              {errorOverlay?.title || 'Action Failed'}
            </Text>

            <Text style={styles.clearModalMessage}>
              {errorOverlay?.message || 'Something went wrong. Please try again.'}
            </Text>

            <View style={styles.errorActionWrap}>
              <Button
                title="OK"
                onPress={() => setErrorOverlay(null)}
                compact
              />
            </View>
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  content: {
    flex: 1,
    minHeight: 0,
    paddingHorizontal: spacing.md,
  },
  flatList: {
    flex: 1,
    minHeight: 0,
  },
  menuBackdrop: {
  position: 'absolute',
  top: 0,
  left: 0,
  right: 0,
  bottom: 0,
  zIndex: 9,
},
  menu: {
    position: 'absolute',
    top: spacing.xxxl * 2,
    right: spacing.md,
    zIndex: 10,
    elevation: 8,
    width: spacing.xxxl * 5,
    backgroundColor: colors.white,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.sm,
  },
  menuHeading: {
    ...text.caption,
    color: colors.textMuted,
    fontWeight: '700',
  },
  menuSubtitleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: spacing.xs,
    marginBottom: spacing.xs,
  },
  menuSubtitle: {
    ...text.caption,
    color: colors.textSecondary,
  },
  menuItem: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    paddingVertical: spacing.sm,
  },
  menuItemDisabled: {
    opacity: 0.55,
  },
  menuText: {
    ...text.caption,
    color: colors.text,
    flex: 1,
  },
  blockMenuText: {
    ...text.caption,
    color: colors.error,
    flex: 1,
    fontWeight: '600',
  },
  menuTextMuted: {
    color: colors.textMuted,
  },
  blockDisabledHint: {
    ...text.caption,
    color: colors.textMuted,
    marginTop: 2,
  },
  listingCard: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.white,
    padding: spacing.md,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    marginVertical: spacing.md,
    gap: spacing.md,
  },
  listingIcon: {
    width: spacing.xxxl,
    height: spacing.xxxl,
    borderRadius: radius.input,
    backgroundColor: colors.primarySoftPressed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  listingInfo: {
    flex: 1,
    gap: spacing.xs,
  },
  listingLabel: {
    ...text.caption,
    color: colors.textMuted,
  },
  listingTitle: {
    ...text.title,
  },
  blockedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.primarySoftPressed,
    padding: spacing.sm,
    borderRadius: radius.card,
    gap: spacing.xs,
    marginBottom: spacing.sm,
  },
  blockedText: {
    ...text.caption,
    color: colors.error,
    flex: 1,
  },
  unblockText: {
    ...text.caption,
    color: colors.primary,
    fontWeight: '700',
  },
  loader: {
    marginTop: spacing.xl,
  },
  messageList: {
    paddingVertical: spacing.md,
    gap: spacing.sm,
  },
  messageListEmpty: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  messageWrapper: {
    maxWidth: '80%',
    gap: spacing.xs,
  },
  messageWrapperMe: {
    alignSelf: 'flex-end',
    alignItems: 'flex-end',
  },
  messageWrapperThem: {
    alignSelf: 'flex-start',
    alignItems: 'flex-start',
  },
  bubble: {
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    borderRadius: radius.card,
  },
  bubbleMe: {
    backgroundColor: colors.primary,
    borderBottomRightRadius: spacing.xs,
  },
  bubbleThem: {
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderBottomLeftRadius: spacing.xs,
  },
  messageText: {
    ...text.body,
  },
  messageTextMe: {
    color: colors.white,
  },
  messageTextThem: {
    color: colors.text,
  },
  messageTime: {
    ...text.caption,
    color: colors.textMuted,
  },
  messageTimeMe: {
    textAlign: 'right',
  },
  messageTimeThem: {
    textAlign: 'left',
  },
  emptyMessages: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xxl,
    gap: spacing.sm,
  },
  emptyText: {
    ...text.caption,
    color: colors.textMuted,
  },
  composerSafeArea: {
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  composer: {
    backgroundColor: colors.white,
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    gap: spacing.sm,
  },
  quickReplies: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.xs,
  },
  quickReply: {
    borderWidth: 1,
    borderColor: colors.borderStrong,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: 6,
  },
  quickReplyText: {
    ...text.caption,
    color: colors.primary,
    fontWeight: '600',
  },
  inputRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
  },
  input: {
    flex: 1,
    minHeight: spacing.xxxl + spacing.sm,
    maxHeight: spacing.xxxl * 3,
    backgroundColor: colors.bg,
    borderRadius: radius.pill,
    paddingHorizontal: spacing.md,
    paddingVertical: spacing.sm,
    ...text.body,
  },
  sendButton: {
    width: spacing.xxxl + spacing.sm,
    height: spacing.xxxl + spacing.sm,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    opacity: 0.5,
  },
  clearOverlay: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  clearModalCard: {
    width: '100%',
    maxWidth: 400,
    backgroundColor: colors.white,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.md,
    ...shadow.card,
  },
  clearIconCircle: {
    width: spacing.xxxl + spacing.lg,
    height: spacing.xxxl + spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.goldSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  clearModalTitle: {
    ...text.h2,
    textAlign: 'center',
  },
  clearModalMessage: {
    ...text.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  clearModalActions: {
    flexDirection: 'row',
    gap: spacing.sm,
    width: '100%',
    marginTop: spacing.xs,
  },
  clearModalButtonWrap: {
    flex: 1,
  },
  errorIconCircle: {
    width: spacing.xxxl + spacing.lg,
    height: spacing.xxxl + spacing.lg,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoftPressed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  errorActionWrap: {
    width: '100%',
    marginTop: spacing.xs,
  },
});
