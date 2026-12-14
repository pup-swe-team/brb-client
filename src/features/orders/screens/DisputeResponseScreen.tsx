// OWNER: Danielo | CP-903
// Borrower response/evidence-submission UI for disputed orders / damage claims.

import React, { useCallback, useState } from 'react';
import {
  Image,
  Modal,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CommonActions, useFocusEffect } from '@react-navigation/native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';
import { Button, Card, ScreenContainer, TopBar } from '../../../shared/components';
import { colors, radius, shadow, spacing, text } from '../../../theme';
import {
  DamageEvidenceFile,
  getOrder,
  hasBorrowerResponded,
  submitDisputeResponse,
} from '../services/ordersService';

type EvidenceFile = ImagePicker.ImagePickerAsset;

export default function DisputeResponseScreen({ navigation, route }: any) {
  const insets = useSafeAreaInsets();
  const { orderId } = route.params as { orderId: string };

  const [description, setDescription] = useState('');
  const [photo, setPhoto] = useState<EvidenceFile | null>(null);
  const [video, setVideo] = useState<EvidenceFile | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [alreadyResponded, setAlreadyResponded] = useState(() =>
    hasBorrowerResponded(null, orderId),
  );
  const [successVisible, setSuccessVisible] = useState(false);
  const [errorModal, setErrorModal] = useState<{ title: string; message: string } | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      if (hasBorrowerResponded(null, orderId)) {
        setAlreadyResponded(true);
      }
      getOrder(orderId, 'Borrower')
        .then((order) => {
          if (active && hasBorrowerResponded(order, orderId)) {
            setAlreadyResponded(true);
          }
        })
        .catch(() => {});
      return () => {
        active = false;
      };
    }, [orderId]),
  );

  const resetToOrderDetail = () => {
    setSuccessVisible(false);
    requestAnimationFrame(() => {
      navigation.dispatch(
        CommonActions.reset({
          index: 1,
          routes: [
            { name: 'Tabs', params: { screen: 'Profile' } },
            { name: 'OrderDetail', params: { orderId, role: 'Borrower' } },
          ],
        }),
      );
    });
  };

  const resetToDashboard = () => {
    setSuccessVisible(false);
    requestAnimationFrame(() => {
      navigation.dispatch(
        CommonActions.reset({
          index: 0,
          routes: [{ name: 'Tabs', params: { screen: 'Profile' } }],
        }),
      );
    });
  };

  const selectEvidence = async (type: 'photo' | 'video') => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!permission.granted) {
        setErrorModal({
          title: 'Permission Required',
          message: 'Please allow gallery access to attach counter-evidence.',
        });
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: type === 'photo' ? ['images'] : ['videos'],
        allowsEditing: type === 'photo',
        quality: 0.8,
        videoMaxDuration: 60,
      });

      if (result.canceled || !result.assets?.length) return;

      if (type === 'photo') setPhoto(result.assets[0]);
      else setVideo(result.assets[0]);
      setError('');
    } catch {
      setErrorModal({
        title: 'Selection Failed',
        message: 'Unable to open gallery. Please try again.',
      });
    }
  };

  const handleSubmit = async () => {
    if (submitting || submitted || alreadyResponded) return;
    if (!description.trim()) {
      const msg = 'Please provide an explanation or counter-statement.';
      setError(msg);
      setErrorModal({ title: 'Missing Explanation', message: msg });
      return;
    }

    const evidence: DamageEvidenceFile[] = [];
    if (photo) {
      evidence.push({ kind: 'photo', uri: photo.uri, fileName: photo.fileName, mimeType: photo.mimeType, file: photo.file });
    }
    if (video) {
      evidence.push({ kind: 'video', uri: video.uri, fileName: video.fileName, mimeType: video.mimeType, file: video.file });
    }

    setSubmitting(true);
    setError('');
    try {
      await submitDisputeResponse(orderId, description, evidence);
      setSubmitted(true);
      setAlreadyResponded(true);
      setSuccessVisible(true);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to submit your response. Please try again.';
      setError(msg);
      setErrorModal({ title: 'Submission Failed', message: msg });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={s.root}>
      <TopBar title="Dispute Response" onBack={() => navigation.goBack()} />

      <View style={s.body}>
        <ScreenContainer scroll edges={[]}>
        <View style={s.content}>
          <Text style={text.caption}>Order #{orderId}</Text>
          <Text style={s.heading}>Respond to Damage Claim</Text>
          <Text style={s.subtitle}>
            The lender reported item damage or missing components. Submit your explanation and photo or video evidence.
          </Text>

          {alreadyResponded ? (
            <Card style={s.card}>
              <Text style={s.label}>Response Already Submitted</Text>
              <Text style={s.subtitle}>
                You have already submitted your counter-statement and evidence for this dispute.
              </Text>
            </Card>
          ) : (
            <>
              <Card style={s.card}>
            <Text style={s.label}>Your Explanation</Text>
            <TextInput
              value={description}
              onChangeText={(v) => {
                setDescription(v);
                setError('');
              }}
              placeholder="Explain the item condition during handover and return..."
              placeholderTextColor={colors.textMuted}
              multiline
              textAlignVertical="top"
              style={s.input}
              accessibilityLabel="Dispute response description"
            />
          </Card>

          <Card style={s.card}>
            <Text style={s.label}>Photo evidence (Optional)</Text>
            <Button
              title={photo ? 'Replace Photo' : 'Select Photo'}
              variant="secondary"
              onPress={() => selectEvidence('photo')}
            />
            {photo ? (
              <View style={s.previewContainer}>
                <Image source={{ uri: photo.uri }} style={s.photoPreview} />
                <View style={s.fileInfo}>
                  <Text style={s.fileName} numberOfLines={1}>
                    {photo.fileName || 'Selected photo'}
                  </Text>
                  <Text style={text.caption}>Photo attached</Text>
                </View>
                <Pressable onPress={() => setPhoto(null)} accessibilityLabel="Remove photo">
                  <Ionicons name="trash-outline" size={20} color={colors.error} />
                </Pressable>
              </View>
            ) : null}
          </Card>

          <Card style={s.card}>
            <Text style={s.label}>Video evidence (Optional)</Text>
            <Button
              title={video ? 'Replace Video' : 'Select Video'}
              variant="secondary"
              onPress={() => selectEvidence('video')}
            />
            {video ? (
              <View style={s.previewContainer}>
                <View style={s.videoPreview}>
                  <Ionicons name="videocam" size={24} color={colors.primary} />
                </View>
                <View style={s.fileInfo}>
                  <Text style={s.fileName} numberOfLines={1}>
                    {video.fileName || 'Selected video'}
                  </Text>
                  <Text style={text.caption}>Video attached</Text>
                </View>
                <Pressable onPress={() => setVideo(null)} accessibilityLabel="Remove video">
                  <Ionicons name="trash-outline" size={20} color={colors.error} />
                </Pressable>
              </View>
            ) : null}
          </Card>

          <View style={s.notice}>
            <Ionicons name="information-circle-outline" size={18} color={colors.primary} />
            <Text style={s.noticeText}>
              Your response and evidence will be recorded and attached to the case dossier for administrator review.
            </Text>
          </View>

            {error ? <Text style={s.error}>{error}</Text> : null}
            </>
          )}
        </View>
      </ScreenContainer>
      </View>

      <SafeAreaView edges={['bottom']} style={s.footerSafeArea}>
        <View
          style={[
            s.footer,
            {
              paddingBottom:
                Platform.OS === 'android' && insets.bottom === 0
                  ? spacing.xl
                  : spacing.md,
            },
          ]}
        >
          <Button
            title={alreadyResponded ? 'View Order' : 'Submit Response'}
            onPress={alreadyResponded ? resetToOrderDetail : handleSubmit}
            loading={!alreadyResponded && submitting}
            disabled={!alreadyResponded && (submitting || submitted)}
            compact
          />
        </View>
      </SafeAreaView>

      <Modal
        transparent
        visible={successVisible}
        animationType="fade"
        onRequestClose={resetToOrderDetail}
      >
        <View style={s.modalBackdrop}>
          <View style={s.modalCard}>
            <View style={s.modalIconSuccess}>
              <Ionicons name="checkmark-circle" size={34} color={colors.success} />
            </View>
            <Text style={s.modalTitle}>Response Submitted</Text>
            <Text style={s.modalMessage}>
              Your statement and counter-evidence have been recorded for dispute resolution.
            </Text>
            <View style={s.modalActions}>
              <Button title="View Order" onPress={resetToOrderDetail} compact />
              <Button
                title="Back to Dashboard"
                variant="secondary"
                onPress={resetToDashboard}
                compact
              />
            </View>
          </View>
        </View>
      </Modal>

      <Modal
        transparent
        visible={errorModal !== null}
        animationType="fade"
        onRequestClose={() => setErrorModal(null)}
      >
        <View style={s.modalBackdrop}>
          <View style={s.modalCard}>
            <View style={s.modalIconError}>
              <Ionicons name="alert-circle-outline" size={34} color={colors.error} />
            </View>
            <Text style={s.modalTitle}>{errorModal?.title || 'Error'}</Text>
            <Text style={s.modalMessage}>
              {errorModal?.message || 'Something went wrong. Please try again.'}
            </Text>
            <View style={s.modalActions}>
              <Button title="OK" onPress={() => setErrorModal(null)} compact />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.bg },
  body: { flex: 1 },
  content: { paddingVertical: spacing.md, gap: spacing.md },
  heading: { ...text.title, fontSize: 18, color: colors.text },
  subtitle: { ...text.body, color: colors.textSecondary, fontSize: 14 },
  card: { padding: spacing.md, gap: spacing.sm },
  label: { ...text.body, fontWeight: '600', color: colors.text },
  input: {
    minHeight: 100,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: spacing.md,
    ...text.body,
  },
  previewContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.bg,
    padding: spacing.sm,
    borderRadius: radius.card,
    marginTop: spacing.xs,
  },
  photoPreview: {
    width: 60,
    height: 60,
    borderRadius: radius.input,
  },
  videoPreview: {
    width: 60,
    height: 60,
    borderRadius: radius.input,
    backgroundColor: colors.primarySoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileInfo: { flex: 1, gap: 2 },
  fileName: { ...text.body, fontWeight: '600', fontSize: 13 },
  notice: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: colors.warningSoft,
    padding: spacing.md,
    borderRadius: radius.card,
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
  },
  noticeText: { ...text.caption, color: colors.textSecondary, flex: 1 },
  error: { ...text.caption, color: colors.error },
  footerSafeArea: {
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  footer: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.sm,
    backgroundColor: colors.white,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: colors.overlay,
    justifyContent: 'center',
    alignItems: 'center',
    padding: spacing.lg,
  },
  modalCard: {
    width: '100%',
    maxWidth: 380,
    backgroundColor: colors.white,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.md,
    ...shadow.card,
  },
  modalIconSuccess: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.successSoft,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalIconError: {
    width: 56,
    height: 56,
    borderRadius: radius.pill,
    backgroundColor: colors.primarySoftPressed,
    alignItems: 'center',
    justifyContent: 'center',
  },
  modalTitle: {
    ...text.h2,
    textAlign: 'center',
  },
  modalMessage: {
    ...text.body,
    color: colors.textSecondary,
    textAlign: 'center',
  },
  modalActions: {
    width: '100%',
    gap: spacing.sm,
    marginTop: spacing.xs,
  },
});
