export type MobilePlatform = 'ios' | 'android' | 'desktop'

export const NSO_PACKAGE_ID = 'com.nintendo.znca'
/** Official Nintendo Switch App web-service ID for SplatNet 3 (イカリング3 / 鱿鱼圈3) */
export const SPLATNET3_SERVICE_ID = '4834290508791808'
export const SPLATNET3_DEEP_LINK_PATH = `znca/game/${SPLATNET3_SERVICE_ID}`
export const NSO_IOS_SCHEME = `${NSO_PACKAGE_ID}://${SPLATNET3_DEEP_LINK_PATH}`
export const NSO_APP_STORE_URL = 'https://apps.apple.com/app/nintendo-switch-online/id1234394418'
export const NSO_PLAY_STORE_URL = `https://play.google.com/store/apps/details?id=${NSO_PACKAGE_ID}`
export const NSO_ANDROID_INTENT_URL = `intent://${SPLATNET3_DEEP_LINK_PATH}#Intent;package=${NSO_PACKAGE_ID};scheme=${NSO_PACKAGE_ID};S.browser_fallback_url=${encodeURIComponent(NSO_PLAY_STORE_URL)};end`

/** Lightweight client-side OS detection for picking the best mobile app launcher URL. */
export function detectMobilePlatform(
  userAgent = typeof navigator !== 'undefined' ? navigator.userAgent : ''
): MobilePlatform {
  const ua = userAgent || ''
  if (/android/i.test(ua)) return 'android'
  if (/iPhone|iPad|iPod/i.test(ua)) return 'ios'
  // iPadOS 13+ desktop-class Safari reports Macintosh with touch points
  if (
    typeof navigator !== 'undefined' &&
    /Macintosh/i.test(ua) &&
    typeof navigator.maxTouchPoints === 'number' &&
    navigator.maxTouchPoints > 1
  ) {
    return 'ios'
  }
  return 'desktop'
}

/**
 * Returns the platform-appropriate URL to launch SplatNet 3 inside the Nintendo Switch App:
 * - Android Chrome: `intent://` deep-links straight to SplatNet 3 and falls back to Google Play automatically.
 * - iOS Safari: `com.nintendo.znca://znca/game/4834290508791808` opens SplatNet 3 in the installed app.
 * - Desktop: opens the App Store listing page.
 */
export function getNintendoAppLaunchUrl(platform: MobilePlatform): string {
  switch (platform) {
    case 'android':
      return NSO_ANDROID_INTENT_URL
    case 'ios':
      return NSO_IOS_SCHEME
    case 'desktop':
      return NSO_APP_STORE_URL
  }
}
