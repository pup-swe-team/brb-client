
// OWNER: Danielo | CP-903
// Document and resolve item damage/missing-item disputes at return.

import React, { useCallback, useState } from 'react';
import {
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { CommonActions, useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import * as ImagePicker from 'expo-image-picker';

import {
  Button,
  Card,
  ScreenContainer,
  TopBar,
} from '../../../shared/components';
import { colors, spacing, text, radius } from '../../../theme';
import {
  DamageEvidenceFile,
  getOrder,
  hasDisputeFiled,
  isDisputeFiledLocally,
  submitDamageReport,
} from '../services/ordersService';

type EvidenceFile = ImagePicker.ImagePickerAsset;

export default function ReportDamageScreen({ navigation, route }: any) {
  const insets = useSafeAreaInsets();
  const { orderId, returnCode } = route.params as {
    orderId: string;
    returnCode?: string;
  };

  const [description, setDescription] = useState('');
  const [photo, setPhoto] = useState<EvidenceFile | null>(null);
  const [video, setVideo] = useState<EvidenceFile | null>(null);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [alreadyDisputed, setAlreadyDisputed] = useState(() =>
    isDisputeFiledLocally(orderId),
  );
  const [successVisible, setSuccessVisible] = useState(false);
  const [errorModal, setErrorModal] = useState<{ title: string; message: string } | null>(null);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      if (isDisputeFiledLocally(orderId)) {
        setAlreadyDisputed(true);
      }
      getOrder(orderId, 'Lender')
        .then((order) => {
          if (active && hasDisputeFiled(order, orderId)) {
            setAlreadyDisputed(true);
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
            { name: 'OrderDetail', params: { orderId, role: 'Lender' } },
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
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        setErrorModal({
          title: 'Permission Required',
          message: 'Please allow gallery access to attach evidence.',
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

      if (type === 'photo') {
        setPhoto(result.assets[0]);
      } else {
        setVideo(result.assets[0]);
      }

      setError('');
    } catch {
      setErrorModal({
        title: 'Selection Failed',
        message: 'Unable to open your gallery. Please try again.',
      });
    }
  };

  const handleSubmit = async () => {
    if (submitting || submitted || alreadyDisputed) return;

    if (!description.trim()) {
      setError('Please describe the damage or missing items.');
      return;
    }

    if (!photo) {
      setError('Please attach at least one photo.');
      return;
    }

    if (!video) {
      setError('Please attach at least one video.');
      return;
    }

    const evidence: DamageEvidenceFile[] = [
      { kind: 'photo', uri: photo.uri, fileName: photo.fileName, mimeType: photo.mimeType, file: photo.file },
      { kind: 'video', uri: video.uri, fileName: video.fileName, mimeType: video.mimeType, file: video.file },
    ];

    setSubmitting(true);
    setError('');
    try {
      // Submit atomically with returnCode when coming from return verification so
      // an interrupted or failed upload never leaves the order Disputed with 0 evidence.
      await submitDamageReport(orderId, description, evidence, returnCode);
      setSubmitted(true);
      setAlreadyDisputed(true);
      setSuccessVisible(true);
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Unable to submit the damage report. Please try again.';
      setError(msg);
      setErrorModal({ title: 'Submission Failed', message: msg });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <View style={styles.root}>
      <TopBar title="Report Damage" onBack={() => navigation.goBack()} />

      <View style={styles.body}>
        <ScreenContainer scroll edges={[]}>
          <View style={styles.content}>
            <Text style={text.caption}>Order #{orderId}</Text>

            <Text style={styles.heading}>
              Report damage or missing items
            </Text>

            <Text style={styles.subtitle}>
              Describe the item&apos;s condition after it was returned. Provide
              photo and video evidence to support your report.
            </Text>

            {alreadyDisputed ? (
              <Card style={styles.card}>
                <Text style={styles.label}>Dispute Already Filed</Text>
                <Text style={styles.subtitle}>
                  A damage dispute has already been submitted for this order. Only one dispute per order is allowed.
                </Text>
              </Card>
            ) : (
              <>
                <Card style={styles.card}>
              <Text style={styles.label}>What happened?</Text>

              <TextInput
                value={description}
                onChangeText={(value) => {
                  setDescription(value);
                  setError('');
                }}
                placeholder="Describe the damage or missing items..."
                placeholderTextColor={colors.textMuted}
                multiline
                textAlignVertical="top"
                style={styles.input}
                accessibilityLabel="Damage description"
              />

              <Text style={styles.helper}>
                Include details about the item&apos;s condition and missing parts.
              </Text>
            </Card>

            <Card style={styles.card}>
              <Text style={styles.label}>Photo evidence *</Text>
              <Text style={styles.helper}>
                At least one photo is required.
              </Text>

              <Button
                title={photo ? 'Replace Photo' : 'Select Photo'}
                variant="secondary"
                onPress={() => selectEvidence('photo')}
              />

              {photo ? (
                <View style={styles.previewContainer}>
                  <Image
                    source={{ uri: photo.uri }}
                    style={styles.photoPreview}
                  />

                  <View style={styles.fileInfo}>
                    <Text style={styles.fileName} numberOfLines={1}>
                      {photo.fileName || 'Selected photo'}
                    </Text>
                    <Text style={styles.helper}>Photo attached</Text>
                  </View>

                  <Pressable
                    onPress={() => setPhoto(null)}
                    accessibilityLabel="Remove photo"
                  >
                    <Ionicons
                      name="trash-outline"
                      size={21}
                      color={colors.error}
                    />
                  </Pressable>
                </View>
              ) : (
                <Text style={styles.helper}>No photo attached</Text>
              )}
            </Card>

            <Card style={styles.card}>
              <Text style={styles.label}>Video evidence *</Text>
              <Text style={styles.helper}>
                At least one video is required. Maximum duration: 60 seconds.
              </Text>

              <Button
                title={video ? 'Replace Video' : 'Select Video'}
                variant="secondary"
                onPress={() => selectEvidence('video')}
              />

              {video ? (
                <View style={styles.previewContainer}>
                  <View style={styles.videoPreview}>
                    <Ionicons
                      name="videocam"
                      size={28}
                      color={colors.primary}
                    />
                  </View>

                  <View style={styles.fileInfo}>
                    <Text style={styles.fileName} numberOfLines={1}>
                      {video.fileName || 'Selected video'}
                    </Text>
                    <Text style={styles.helper}>Video attached</Text>
                  </View>

                  <Pressable
                    onPress={() => setVideo(null)}
                    accessibilityLabel="Remove video"
                  >
                    <Ionicons
                      name="trash-outline"
                      size={21}
                      color={colors.error}
                    />
                  </Pressable>
                </View>
              ) : (
                <Text style={styles.helper}>No video attached</Text>
              )}
            </Card>

            <View style={styles.notice}>
              <Ionicons
                name="alert-circle-outline"
                size={18}
                color={colors.warning}
              />
                <Text style={styles.noticeText}>
                  Submitting this form will mark the order as Disputed and send your
                  damage report and evidence for admin review.
                </Text>
              </View>

              {error ? <Text style={styles.error}>{error}</Text> : null}
              </>
            )}
          </View>
        </ScreenContainer>
      </View>

      <View
        style={[
          styles.footer,
          { paddingBottom: Math.max(insets.bottom, spacing.md) + spacing.sm },
        ]}
      >
        <Button
          title={alreadyDisputed ? 'View Order' : 'Submit Damage Report'}
          onPress={alreadyDisputed ? resetToOrderDetail : handleSubmit}
          loading={!alreadyDisputed && submitting}
          disabled={!alreadyDisputed && (submitting || submitted)}
        />
      </View>

      <Modal
        transparent
        visible={successVisible}
        animationType="fade"
        onRequestClose={resetToOrderDetail}
      >
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalIconSuccess}>
              <Ionicons name="checkmark-circle" size={34} color={colors.success} />
            </View>
            <Text style={styles.modalTitle}>Damage Report Submitted</Text>
            <Text style={styles.modalMessage}>
              Your report and evidence were sent for review. The order is now marked Disputed until resolved.
            </Text>
            <View style={styles.modalActions}>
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
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <View style={styles.modalIconError}>
              <Ionicons name="alert-circle-outline" size={34} color={colors.error} />
            </View>
            <Text style={styles.modalTitle}>{errorModal?.title || 'Error'}</Text>
            <Text style={styles.modalMessage}>
              {errorModal?.message || 'Something went wrong. Please try again.'}
            </Text>
            <View style={styles.modalActions}>
              <Button title="OK" onPress={() => setErrorModal(null)} compact />
            </View>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    backgroundColor: colors.bg,
  },
  body: {
    flex: 1,
  },
  content: {
    gap: spacing.md,
    paddingBottom: spacing.md,
  },
  heading: {
    ...text.h2,
    fontSize: 18,
  },
  subtitle: {
    ...text.body,
    color: colors.textSecondary,
    fontSize: 12,
    lineHeight: 18,
  },
  card: {
    gap: spacing.sm,
    padding: 14,
  },
  label: {
    ...text.body,
    fontWeight: '600',
  },
  input: {
    minHeight: 110,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.input,
    backgroundColor: colors.white,
    padding: 12,
    color: colors.text,
    fontSize: 14,
  },
  helper: {
    ...text.caption,
    color: colors.textSecondary,
    fontSize: 11,
  },
  previewContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    marginTop: 8,
    padding: 10,
    borderRadius: 8,
    backgroundColor: colors.bg,
  },
  photoPreview: {
    width: 58,
    height: 58,
    borderRadius: 7,
  },
  videoPreview: {
    width: 58,
    height: 58,
    borderRadius: 7,
    backgroundColor: colors.white,
    alignItems: 'center',
    justifyContent: 'center',
  },
  fileInfo: {
    flex: 1,
    minWidth: 0,
  },
  fileName: {
    ...text.body,
    fontSize: 12,
    fontWeight: '600',
  },
  notice: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    borderWidth: 1,
    borderColor: colors.warning,
    borderRadius: 8,
    padding: 12,
  },
  noticeText: {
    ...text.caption,
    color: colors.warning,
    flex: 1,
    lineHeight: 17,
  },
  error: {
    ...text.caption,
    color: colors.error,
  },
  footer: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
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
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.md,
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
