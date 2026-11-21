export const colors = {
  primary: '#009DE0',
  primaryDark: '#0086C3',
  primarySoft: '#E5F6FD', // tinted background for secondary buttons
  text: '#202125',
  textSecondary: '#6B6C72',
  textMuted: '#9A9BA0',
  bg: '#FFFFFF',
  bgSoft: '#F4F4F5',
  border: '#E8E8EA',
  success: '#1DB954',
  successSoft: '#E6F8EC',
  warning: '#F5A524',
  warningSoft: '#FEF4E2',
  danger: '#E0393E',
  dangerSoft: '#FDECEC',
  overlay: 'rgba(0,0,0,0.45)',
};

export const radius = { sm: 8, md: 12, lg: 16, xl: 24, pill: 999 };
export const space = { xs: 4, sm: 8, md: 12, lg: 16, xl: 24, xxl: 32 };

export const font = {
  h1: { fontSize: 28, fontWeight: '800' as const, color: colors.text, letterSpacing: -0.5 },
  h2: { fontSize: 22, fontWeight: '800' as const, color: colors.text, letterSpacing: -0.3 },
  h3: { fontSize: 17, fontWeight: '700' as const, color: colors.text },
  body: { fontSize: 15, color: colors.text },
  small: { fontSize: 13, color: colors.textSecondary },
  tiny: { fontSize: 11, color: colors.textMuted },
};

export const shadow = {
  shadowColor: '#000',
  shadowOpacity: 0.08,
  shadowRadius: 12,
  shadowOffset: { width: 0, height: 4 },
  elevation: 3,
};
