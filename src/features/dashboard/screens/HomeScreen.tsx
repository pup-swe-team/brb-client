// OWNER: Danielo | Additional Ticket: Home Page Refinement
// Refine homepage layout & replace hardcoded listings with live database data.

import React, { useCallback, useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { LinearGradient } from 'expo-linear-gradient';
import { useFocusEffect } from '@react-navigation/native';

import { colors, fonts, radius, shadow, spacing, text } from '../../../theme';
import { VerifiedLabel, AffiliationType } from '../../../shared/components';
import { extractApiError } from '../../../services/http';
import { searchListings } from '../../search/services/searchListings';
import { EMPTY_FILTERS, Listing } from '../../search/types';

/* =========================================================
   CATEGORIES
========================================================= */

const categories = [
  {
    label: 'Textbooks',
    icon: 'book-outline' as const,
  },
  {
    label: 'Electronics',
    icon: 'calculator-outline' as const,
  },
  {
    label: 'Lab Equipment',
    icon: 'flask-outline' as const,
  },
  {
    label: 'Notes',
    icon: 'documents-outline' as const,
  },
];

interface DisplayListing {
  id: string;
  title: string;
  owner: string;
  ownerId?: string;
  affiliation?: AffiliationType;
  verified: boolean;
  location: string;
  price: string;
  rating: string;
  image: string;
  photos?: string[];
  category?: string;
  availableFrom?: string;
  availableTo?: string;
  maxDurationDays?: number;
}

type HomeFilter = 'all' | 'available' | 'free' | 'rent';

/* =========================================================
   HOME SCREEN
========================================================= */

export default function HomeScreen({ navigation }: any) {
  const [items, setItems] = useState<DisplayListing[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilter, setActiveFilter] = useState<HomeFilter>('all');

  // Convert API Listing to DisplayListing
  const mapApiListing = useCallback((l: Listing): DisplayListing => {
    const isFree = !l.price || l.price.toUpperCase().includes('FREE') || l.price === '₱0' || l.price === '0';
    const displayPrice = isFree
      ? 'FREE'
      : l.price?.includes('day') || l.price?.includes('/')
      ? l.price
      : `${l.price} / day`;

    return {
      id: l.id,
      title: l.title,
      owner: l.ownerName || 'BRB Lender',
      ownerId: l.ownerId,
      affiliation: 'Student',
      verified: l.ownerVerified,
      location: l.location || 'PUP Main Campus',
      price: displayPrice,
      rating: l.rating > 0 ? l.rating.toFixed(1) : 'New',
      image: l.imageUrl || l.photos?.[0] || 'https://images.unsplash.com/photo-1544947950-fa07a98d237f?w=600',
      photos: l.photos,
      category: l.category,
      availableFrom: l.availableFrom,
      availableTo: l.availableTo,
      maxDurationDays: l.maxDurationDays,
    };
  }, []);

  const loadListings = useCallback(async () => {
    try {
      setLoadError(null);
      const res = await searchListings({
        keyword: '',
        sort: 'newest',
        page: 1,
        pageSize: 50,
        filters: EMPTY_FILTERS,
      });

      setItems((res.items ?? []).map(mapApiListing));
    } catch (err) {
      setLoadError(extractApiError(err));
      setItems([]);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [mapApiListing]);

  useFocusEffect(
    useCallback(() => {
      let active = true;
      searchListings({
        keyword: '',
        sort: 'newest',
        page: 1,
        pageSize: 50,
        filters: EMPTY_FILTERS,
      })
        .then((res) => {
          if (!active) return;
          setLoadError(null);
          setItems((res.items ?? []).map(mapApiListing));
        })
        .catch((err) => {
          if (!active) return;
          setLoadError(extractApiError(err));
          setItems([]);
        })
        .finally(() => {
          if (active) setLoading(false);
        });

      return () => {
        active = false;
      };
    }, [mapApiListing]),
  );

  const onRefresh = () => {
    setRefreshing(true);
    loadListings();
  };

  const filteredListings = useMemo(() => {
    return items.filter((item) => {
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase().trim();
        const match =
          item.title.toLowerCase().includes(q) ||
          item.owner.toLowerCase().includes(q) ||
          item.location.toLowerCase().includes(q) ||
          (item.category && item.category.toLowerCase().includes(q));
        if (!match) return false;
      }

      if (activeFilter === 'available') {
        const today = new Date().toISOString().slice(0, 10);
        if (item.availableFrom && item.availableFrom > today) return false;
      } else if (activeFilter === 'free') {
        const isFree = item.price.toUpperCase().includes('FREE') || item.price === '₱0';
        if (!isFree) return false;
      } else if (activeFilter === 'rent') {
        const isFree = item.price.toUpperCase().includes('FREE') || item.price === '₱0';
        if (isFree) return false;
      }
      return true;
    });
  }, [items, searchQuery, activeFilter]);

  const handleSearchSubmit = () => {
    if (searchQuery.trim()) {
      navigation.navigate('Search', { keyword: searchQuery.trim() });
    } else {
      navigation.navigate('Search');
    }
  };

  const handleCategoryPress = (categoryLabel: string) => {
    navigation.navigate('Search', { category: categoryLabel });
  };

  const openItemDetail = (item: DisplayListing) => {
    navigation.navigate('ItemDetail', {
      item: {
        id: item.id,
        title: item.title,
        author: item.owner,
        lenderName: item.owner,
        lenderId: item.ownerId,
        lenderVerified: item.verified,
        affiliation: item.affiliation,
        image: item.image,
        photos: item.photos,
        price: item.price,
        location: item.location,
        rating: item.rating,
        category: item.category || 'General',
        availableFrom: item.availableFrom,
        availableTo: item.availableTo,
        maxDurationDays: item.maxDurationDays,
      },
    });
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        showsVerticalScrollIndicator={false}
        contentContainerStyle={styles.scrollContent}
        refreshControl={
          <RefreshControl
            refreshing={refreshing}
            onRefresh={onRefresh}
            colors={[colors.primary]}
            tintColor={colors.primary}
          />
        }
      >
        {/* =================================================
            HEADER
        ================================================= */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Borrow. Return. Borrow.</Text>
          <View style={styles.locationRow}>
            <Ionicons name="location-outline" size={13} color={colors.white} />
            <Text style={styles.location}>PUP Sta. Mesa, Manila</Text>
          </View>

          {/* ================= SEARCH ================= */}
          <View style={styles.searchContainer}>
            <Ionicons name="search-outline" size={16} color={colors.textMuted} />
            <TextInput
              style={styles.searchInput}
              placeholder="Search listings, textbooks, equipment..."
              placeholderTextColor={colors.textMuted}
              value={searchQuery}
              onChangeText={setSearchQuery}
              onSubmitEditing={handleSearchSubmit}
              returnKeyType="search"
            />
            {searchQuery ? (
              <Pressable onPress={() => setSearchQuery('')} hitSlop={8}>
                <Ionicons name="close-circle" size={16} color={colors.textMuted} />
              </Pressable>
            ) : null}
          </View>

          {/* ================= FILTERS ================= */}
          <View style={styles.filters}>
            {(
              [
                { key: 'all', label: 'All' },
                { key: 'available', label: 'Available Now' },
                { key: 'free', label: 'Free' },
                { key: 'rent', label: 'For Rent' },
              ] as const
            ).map((f) => {
              const active = activeFilter === f.key;
              return (
                <Pressable
                  key={f.key}
                  style={[styles.filterButton, active && styles.filterButtonActive]}
                  onPress={() => setActiveFilter(f.key)}
                >
                  <Text style={[styles.filterText, active && styles.filterTextActive]}>
                    {f.label}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>

        {/* =================================================
            CATEGORIES
        ================================================= */}
        <View style={styles.categorySection}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Categories</Text>
            <Pressable onPress={() => navigation.navigate('Search')}>
              <Text style={styles.seeAllText}>View All</Text>
            </Pressable>
          </View>

          <View style={styles.categories}>
            {categories.map((category) => (
              <Pressable
                key={category.label}
                style={styles.categoryItem}
                onPress={() => handleCategoryPress(category.label)}
                accessibilityRole="button"
                accessibilityLabel={`Category ${category.label}`}
              >
                <LinearGradient
                  colors={[colors.secondary, colors.primary]}
                  start={{ x: 0.5, y: 0 }}
                  end={{ x: 0.5, y: 1 }}
                  style={styles.categoryIcon}
                >
                  <Ionicons name={category.icon} size={28} color={colors.white} />
                </LinearGradient>
                <Text style={styles.categoryLabel}>{category.label}</Text>
              </Pressable>
            ))}
          </View>
        </View>

        {/* =================================================
            DIVIDER
        ================================================= */}
        <View style={styles.sectionDivider} />

        {/* =================================================
            RECENTLY LISTED
        ================================================= */}
        <View style={styles.listingsSection}>
          <View style={styles.sectionHeaderRow}>
            <Text style={styles.sectionTitle}>Recently Listed</Text>
            <Text style={styles.listingCount}>
              {filteredListings.length} {filteredListings.length === 1 ? 'item' : 'items'}
            </Text>
          </View>

          {loading ? (
            <ActivityIndicator color={colors.primary} style={{ marginTop: spacing.xl }} />
          ) : loadError ? (
            <View style={styles.emptyState}>
              <Ionicons name="cloud-offline-outline" size={40} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>Couldn&apos;t load listings</Text>
              <Text style={styles.emptySubtitle}>{loadError}</Text>
              <Pressable
                style={styles.resetButton}
                onPress={() => {
                  setLoading(true);
                  loadListings();
                }}
              >
                <Text style={styles.resetButtonText}>Try Again</Text>
              </Pressable>
            </View>
          ) : filteredListings.length === 0 ? (
            <View style={styles.emptyState}>
              <Ionicons name="search-outline" size={40} color={colors.textMuted} />
              <Text style={styles.emptyTitle}>
                {items.length === 0 ? 'No listings available yet' : 'No listings found'}
              </Text>
              <Text style={styles.emptySubtitle}>
                {items.length === 0
                  ? 'Listings posted by verified lenders will appear here.'
                  : 'Try adjusting your filter or search query.'}
              </Text>
              {items.length > 0 ? (
                <Pressable
                  style={styles.resetButton}
                  onPress={() => {
                    setSearchQuery('');
                    setActiveFilter('all');
                  }}
                >
                  <Text style={styles.resetButtonText}>Reset filters</Text>
                </Pressable>
              ) : null}
            </View>
          ) : (
            <View style={styles.grid}>
              {filteredListings.map((item) => (
                <Pressable
                  key={item.id}
                  style={styles.card}
                  onPress={() => openItemDetail(item)}
                  accessibilityRole="button"
                  accessibilityLabel={`${item.title}, ${item.price}`}
                >
                  {/* IMAGE */}
                  <Image
                    source={{ uri: item.image }}
                    style={styles.productImage}
                    resizeMode="cover"
                  />

                  {/* TITLE */}
                  <Text style={styles.productTitle} numberOfLines={2}>
                    {item.title}
                  </Text>

                  {/* OWNER */}
                  <View style={{ marginVertical: 3 }}>
                    <VerifiedLabel
                      name={item.owner}
                      affiliation={item.affiliation}
                      verified={item.verified}
                      compact
                    />
                  </View>

                  {/* LOCATION */}
                  <Text style={styles.productLocation} numberOfLines={1}>
                    {item.location}
                  </Text>

                  {/* PRICE + RATING */}
                  <View style={styles.cardBottom}>
                    <Text style={styles.price}>{item.price}</Text>
                    <View style={styles.rating}>
                      <Ionicons name="star" size={11} color={colors.gold} />
                      <Text style={styles.ratingText}>{item.rating}</Text>
                    </View>
                  </View>
                </Pressable>
              ))}
            </View>
          )}
        </View>

        {/* =================================================
            REPORT LINK
        ================================================= */}
        <Pressable
          style={styles.reportButton}
          onPress={() => navigation.navigate('Search')}
          accessibilityRole="button"
        >
          <Ionicons name="help-circle-outline" size={14} color={colors.textMuted} />
          <Text style={styles.reportText}>Looking for something else? Browse all items</Text>
        </Pressable>
      </ScrollView>
    </View>
  );
}

/* =========================================================
   STYLES
========================================================= */

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    width: '100%',
    backgroundColor: colors.bg,
  },
  scrollContent: {
    width: '100%',
    paddingBottom: spacing.xxl,
  },

  /* HEADER */
  header: {
    width: '100%',
    backgroundColor: colors.primary,
    paddingHorizontal: 16,
    paddingTop: 68,
    paddingBottom: 18,
    borderBottomLeftRadius: 24,
    borderBottomRightRadius: 24,
  },
  headerTitle: {
    fontFamily: fonts.heading,
    color: colors.white,
    fontSize: 22,
    fontWeight: '700',
    marginBottom: 4,
  },
  locationRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginBottom: 14,
  },
  location: {
    fontFamily: fonts.medium,
    color: colors.white,
    fontSize: 12,
    fontWeight: '500',
    opacity: 0.9,
  },

  /* SEARCH BAR */
  searchContainer: {
    width: '100%',
    height: 42,
    backgroundColor: colors.white,
    borderRadius: 8,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    ...shadow.card,
  },
  searchInput: {
    flex: 1,
    fontFamily: fonts.body,
    color: colors.text,
    fontSize: 13,
    marginLeft: 8,
    paddingVertical: 0,
  },

  /* FILTERS */
  filters: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: 12,
  },
  filterButton: {
    backgroundColor: 'rgba(255, 255, 255, 0.22)',
    paddingHorizontal: 11,
    paddingVertical: 6,
    borderRadius: 16,
  },
  filterButtonActive: {
    backgroundColor: colors.white,
  },
  filterText: {
    color: colors.white,
    fontSize: 11,
    fontWeight: '600',
  },
  filterTextActive: {
    color: colors.primary,
    fontWeight: '700',
  },

  /* CATEGORIES */
  categorySection: {
    width: '100%',
    paddingHorizontal: 16,
    paddingTop: 22,
    paddingBottom: 18,
  },
  sectionHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 14,
  },
  sectionTitle: {
    fontFamily: fonts.heading,
    color: colors.text,
    fontSize: 16,
    fontWeight: '700',
  },
  seeAllText: {
    fontFamily: fonts.semiBold,
    color: colors.primary,
    fontSize: 12,
    fontWeight: '600',
  },
  categories: {
    width: '100%',
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  categoryItem: {
    width: '23%',
    alignItems: 'center',
  },
  categoryIcon: {
    width: 56,
    height: 56,
    borderRadius: 28,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 8,
    shadowColor: colors.primaryDark,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.25,
    shadowRadius: 3,
    elevation: 3,
  },
  categoryLabel: {
    fontFamily: fonts.semiBold,
    color: colors.textSecondary,
    fontSize: 11,
    fontWeight: '600',
    textAlign: 'center',
  },

  /* DIVIDER */
  sectionDivider: {
    width: '100%',
    height: 1,
    backgroundColor: colors.border,
  },

  /* RECENTLY LISTED */
  listingsSection: {
    width: '100%',
    paddingHorizontal: 16,
    paddingTop: 18,
  },
  listingCount: {
    fontFamily: fonts.medium,
    color: colors.textMuted,
    fontSize: 12,
  },
  grid: {
    width: '100%',
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    rowGap: 12,
  },

  /* PRODUCT CARD */
  card: {
    width: '48.2%',
    backgroundColor: colors.white,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.card,
    padding: 8,
    ...shadow.card,
  },
  productImage: {
    width: '100%',
    aspectRatio: 1,
    borderRadius: 6,
    backgroundColor: colors.primarySoft,
    marginBottom: 6,
  },
  productTitle: {
    fontFamily: fonts.semiBold,
    color: colors.text,
    fontSize: 13,
    fontWeight: '600',
    lineHeight: 17,
    minHeight: 34,
    marginBottom: 2,
  },
  productLocation: {
    fontFamily: fonts.body,
    color: colors.textMuted,
    fontSize: 11,
    marginBottom: 6,
  },
  cardBottom: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  price: {
    fontFamily: fonts.bold,
    color: colors.primary,
    fontSize: 13,
    fontWeight: '700',
  },
  rating: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 3,
  },
  ratingText: {
    color: colors.text,
    fontSize: 11,
    fontWeight: '600',
  },

  /* EMPTY STATE */
  emptyState: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 36,
    gap: 6,
  },
  emptyTitle: {
    ...text.title,
    fontSize: 15,
    color: colors.text,
  },
  emptySubtitle: {
    ...text.caption,
    color: colors.textMuted,
  },
  resetButton: {
    marginTop: 10,
    backgroundColor: colors.primary,
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 14,
  },
  resetButtonText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: '600',
  },

  /* REPORT LINK */
  reportButton: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 5,
    marginTop: 24,
    paddingVertical: 8,
  },
  reportText: {
    color: colors.textMuted,
    fontSize: 11,
  },
});
