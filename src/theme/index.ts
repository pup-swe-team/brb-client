// CoPUP Design System — Color Palette & Typography (Figma "CoPUP: New Palette" & "CoPUP: New Typography")
export const colors = {
  // Core brand swatches
  primary: '#B1193F',      // Crimson 700 — Buttons, nav, headings
  secondary: '#E13C66',    // Crimson 500 — Large display, icons, hover, promo CTAs
  energy: '#FF5F5F',       // Coral 500   — Illustration, badges, banners
  accent: '#FDD564',       // Sun 500     — Highlights, focus ring, Requested pill
  gold: '#FDD564',         // Alias for accent (Sun 500)
  ground: '#FCEDD8',       // Cream page ground

  // Crimson ramp
  crimson50: '#FDE8EC',
  crimson100: '#F9C5D1',
  crimson300: '#EE7A98',
  crimson500: '#E13C66',
  crimson700: '#B1193F',
  crimson900: '#5E0C20',

  // Coral ramp
  coral50: '#FDEAE8',
  coral100: '#FFC5C0',
  coral300: '#FF9490',
  coral500: '#FF5F5F',
  coral700: '#C23535',
  coral900: '#6B1414',

  // Sun ramp
  sun50: '#FFF7DD',
  sun100: '#FFEDB3',
  sun300: '#FFE084',
  sun500: '#FDD564',
  sun700: '#8A5F00',
  sun900: '#4D3200',

  // Neutrals & semantic surfaces
  white: '#FFFFFF',
  bg: '#FCEDD8',
  bgAuth: '#FCEDD8',
  border: '#EFD5B5',
  borderStrong: '#D8BA98',
  text: '#2A1015',
  textSecondary: '#6E4A52',
  textMuted: '#9A7C83',
  textStrong: '#5E0C20',

  // Semantic feedback & soft tints
  primaryDark: '#5E0C20',
  primarySoft: '#FDE8EC',
  primarySoftPressed: '#F9C5D1',
  goldSoft: '#FFEDB3',
  warningSoft: '#FFF7DD',
  errorSoft: '#FDEAE8',
  successSoft: '#E6F7F2',
  infoSoft: '#EEF3FD',

  success: '#2FAF8F',
  warning: '#8A5F00',
  error: '#C23535',
  errorDark: '#6B1414',
  info: '#4B7BE5',
  link: '#B1193F',
  disabled: '#C9B3B8',
  overlay: 'rgba(42,16,21,0.5)',
};

export const brandGradient = ['#FDD564', '#FF5F5F', '#E13C66', '#B1193F'] as const;

export const fonts = {
  display: 'BricolageGrotesque_700Bold',
  heading: 'BricolageGrotesque_700Bold',
  body: 'Figtree_400Regular',
  regular: 'Figtree_400Regular',
  medium: 'Figtree_500Medium',
  semiBold: 'Figtree_600SemiBold',
  bold: 'Figtree_700Bold',
};

export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };
export const radius = { input: 8, button: 8, card: 12, pill: 999 };

export const text = {
  display: {
    fontFamily: fonts.display,
    fontSize: 40,
    lineHeight: 44,
    fontWeight: '700' as const,
    color: colors.primary,
  },
  h1: {
    fontFamily: fonts.heading,
    fontSize: 28,
    lineHeight: 34,
    fontWeight: '700' as const,
    color: colors.text,
  },
  h2: {
    fontFamily: fonts.heading,
    fontSize: 20,
    lineHeight: 26,
    fontWeight: '700' as const,
    color: colors.text,
  },
  h3: {
    fontFamily: fonts.semiBold,
    fontSize: 18,
    lineHeight: 26,
    fontWeight: '600' as const,
    color: colors.text,
  },
  title: {
    fontFamily: fonts.semiBold,
    fontSize: 16,
    lineHeight: 22,
    fontWeight: '600' as const,
    color: colors.text,
  },
  body: {
    fontFamily: fonts.body,
    fontSize: 14,
    lineHeight: 20,
    fontWeight: '400' as const,
    color: colors.text,
  },
  small: {
    fontFamily: fonts.medium,
    fontSize: 13,
    lineHeight: 18,
    fontWeight: '500' as const,
    color: colors.textSecondary,
  },
  caption: {
    fontFamily: fonts.medium,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '500' as const,
    color: colors.textSecondary,
  },
  overline: {
    fontFamily: fonts.semiBold,
    fontSize: 12,
    lineHeight: 16,
    fontWeight: '600' as const,
    letterSpacing: 0.9,
    color: colors.textSecondary,
  },
};

export const shadow = {
  card: {
    shadowColor: '#2A1015',
    shadowOpacity: 0.07,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 2 },
    elevation: 2,
  },
};
