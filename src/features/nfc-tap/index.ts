export { NfcTapLinkButton } from './NfcTapLinkButton'
export { NfcTapPage } from './NfcTapPage'
export {
  buildNfcTapUrl,
  decodeTapQuery,
  DEFAULT_COMM_ERROR_RATE,
  encodeTapTextData,
  estimateNdefUrlBytes,
  getNfcChipFit,
  getTapShareableFields,
  resolveTapPass,
  type NfcChipFit,
  type TapPassDetailRow,
  type TapPassModel,
  type TapPassPayload,
} from './tap-pass'
export {
  detectMobilePlatform,
  getNintendoAppLaunchUrl,
  NSO_ANDROID_INTENT_URL,
  NSO_APP_STORE_URL,
  NSO_IOS_SCHEME,
  NSO_PLAY_STORE_URL,
  type MobilePlatform,
} from './app-launcher'
