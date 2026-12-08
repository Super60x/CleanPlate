/**
 * Client-side public configuration for CleanPlate 2.0.
 * Zero secret AI or RevenueCat server keys are ever bundled in client code.
 */

function readEnv(key: string): string {
  return (process.env[key] ?? '').trim();
}

export const API_BASE_URL = readEnv('EXPO_PUBLIC_API_BASE_URL').replace(/\/+$/, '');
export const APP_CLIENT_TOKEN = readEnv('EXPO_PUBLIC_APP_CLIENT_TOKEN');
export const RC_APPLE_KEY = readEnv('EXPO_PUBLIC_RC_APPLE_KEY');
export const RC_GOOGLE_KEY = readEnv('EXPO_PUBLIC_RC_GOOGLE_KEY');

export const PRIVACY_URL = 'https://cleanplateai.com/privacy';
export const TERMS_URL = 'https://cleanplateai.com/terms';
export const SUPPORT_EMAIL = 'support@cleanplateai.com';
