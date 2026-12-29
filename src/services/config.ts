/**
 * Client-side public configuration for CleanPlate 2.0.
 * Zero secret AI or RevenueCat server keys are ever bundled in client code.
 */

export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL ?? '')
  .trim()
  .replace(/\/+$/, '');
export const APP_CLIENT_TOKEN = (process.env.EXPO_PUBLIC_APP_CLIENT_TOKEN ?? '').trim();
export const RC_APPLE_KEY = (process.env.EXPO_PUBLIC_RC_APPLE_KEY ?? '').trim();
export const RC_GOOGLE_KEY = (process.env.EXPO_PUBLIC_RC_GOOGLE_KEY ?? '').trim();

export const PRIVACY_URL = 'https://cleanplateai.com/privacy';
export const TERMS_URL = 'https://cleanplateai.com/terms';
export const SUPPORT_EMAIL = 'support@cleanplateai.com';
