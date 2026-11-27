import { Platform, ViewStyle } from 'react-native';

export const Spacing = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 20,
  xl: 24,
  xxl: 32,
  s16: 16,
} as const;

export const Radius = {
  sm: 10,
  md: 14,
  lg: 22,
  sheet: 28,
  pill: 999,
  full: 999,
} as const;

export const cardShadow: ViewStyle =
  Platform.OS === 'android'
    ? { elevation: 2 }
    : Platform.OS === 'web'
      ? { boxShadow: '0 1px 2px rgba(15,19,26,0.04), 0 8px 24px -4px rgba(15,19,26,0.06)' }
      : {
          shadowColor: '#0F131A',
          shadowOffset: { width: 0, height: 6 },
          shadowOpacity: 0.06,
          shadowRadius: 16,
        };

export const heroShadow: ViewStyle =
  Platform.OS === 'android'
    ? { elevation: 6 }
    : Platform.OS === 'web'
      ? { boxShadow: '0 12px 32px -6px rgba(15,19,26,0.28), 0 2px 6px rgba(15,19,26,0.12)' }
      : {
          shadowColor: '#0F131A',
          shadowOffset: { width: 0, height: 12 },
          shadowOpacity: 0.22,
          shadowRadius: 24,
        };

export const dockShadow: ViewStyle =
  Platform.OS === 'android'
    ? { elevation: 10 }
    : Platform.OS === 'web'
      ? { boxShadow: '0 10px 30px -6px rgba(15,19,26,0.14), 0 2px 8px rgba(15,19,26,0.06)' }
      : {
          shadowColor: '#0F131A',
          shadowOffset: { width: 0, height: 10 },
          shadowOpacity: 0.14,
          shadowRadius: 22,
        };

/** Space under scrolling content so the floating dock never covers the last card. */
export const tabClearance = (inset = 0) => inset + 96;
