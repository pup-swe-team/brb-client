// Palette: Crimson, Coral and Sun ramps on a cream ground (Figma "Colors & Typography").
export const colors = {
  primary: '#B1193F', primaryDark: '#5E0C20', gold: '#FDD564', goldSoft: '#FFEDB3',
  white: '#FFFFFF', bg: '#FCEDD8', bgAuth: '#FCEDD8', border: '#EFD5B5', borderStrong: '#9A7C83',
  textMuted: '#9A7C83', textSecondary: '#6E4A52', text: '#2A1015', textStrong: '#5E0C20',
  success: '#2FAF8F', warning: '#8A5F00', error: '#C23535', info: '#4B7BE5', link: '#B1193F',
  disabled: '#C9B3B8', overlay: 'rgba(42,16,21,0.5)',
  errorDark: '#6B1414', primarySoftPressed: '#FDE8EC',
  secondary: '#E13C66', energy: '#FF5F5F',
  primarySoft: '#FDE8EC', errorSoft: '#FDEAE8', warningSoft: '#FFF7DD',
};
export const spacing = { xs: 4, sm: 8, md: 12, lg: 16, xl: 20, xxl: 24, xxxl: 32 };
export const radius = { input: 8, button: 8, card: 12, pill: 999 };
export const text = {
  h1: { fontSize: 24, lineHeight: 32, fontWeight: '700' as const, color: colors.text },
  h2: { fontSize: 20, lineHeight: 28, fontWeight: '700' as const, color: colors.text },
  title: { fontSize: 16, lineHeight: 24, fontWeight: '600' as const, color: colors.text },
  body: { fontSize: 14, lineHeight: 20, fontWeight: '400' as const, color: colors.text },
  caption: { fontSize: 12, lineHeight: 16, fontWeight: '400' as const, color: colors.textSecondary },
};
export const shadow = {
  card: { shadowColor: '#2A1015', shadowOpacity: 0.08, shadowRadius: 8, shadowOffset: { width: 0, height: 2 }, elevation: 2 },
};