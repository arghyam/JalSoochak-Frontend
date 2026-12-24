/**
 * Runtime configuration
 *
 * This module provides type-safe access to runtime configuration loaded from /config.js.
 * The config.js file is loaded before the app bundle and can be replaced at deployment time
 * without rebuilding the application.
 */

/**
 * Firebase project credentials for GA4 analytics and the Firestore visitor counter.
 *
 * Absent (or incomplete) means analytics and the visitor counter are fully disabled and
 * the Firebase SDK is never downloaded, which is how dev and staging are expected to run.
 * Only the production config.js should carry this block.
 */
export interface FirebaseRuntimeConfig {
  apiKey?: string
  authDomain?: string
  projectId?: string
  storageBucket?: string
  messagingSenderId?: string
  appId?: string
  measurementId?: string
}

interface AppConfig {
  API_BASE_URL: string
  SINGLE_TENANT_MODE: boolean
  FIREBASE?: FirebaseRuntimeConfig
  CAPTCHA_ENABLED?: boolean
  RECAPTCHA_SITE_KEY?: string
  DEFAULT_AVERAGE_MEMBERS_PER_HOUSEHOLD?: string | number
  DEFAULT_WATER_NORM_LITERS_PER_PERSON_PER_DAY?: string | number
  ANALYTICS_SCHEME_STATUS_CRITICAL_AFTER_DAYS?: number
  MAP_LEGEND_THRESHOLD_GTE_90?: string | number
  MAP_LEGEND_THRESHOLD_GTE_70?: string | number
  MAP_LEGEND_THRESHOLD_GTE_50?: string | number
  MAP_LEGEND_THRESHOLD_GTE_30?: string | number
  MAP_LEGEND_THRESHOLD_GTE_0?: string | number
  /** Adds the national page's Supply Outage Reasons + Reading Submission Rate row. Off when absent. */
  SHOW_NATIONAL_SUPPLY_OUTAGE_CHARTS?: boolean
  SHOW_STAFF_OVERVIEW_SUPPLY_OUTAGE_CHARTS?: boolean
  SHOW_STAFF_OVERVIEW_NON_SUBMISSION_CHARTS?: boolean
  DEFAULT_DASHBOARD_DURATION?: {
    DAYS?: number
    ALLOWED_DAYS?: number[]
  }
  /**
   * Language codes offered in the language switcher. Absent means every language the app
   * ships. Resolved and validated in `src/app/i18n/languages.ts`.
   */
  ENABLED_LANGUAGES?: string[]
  /**
   * Header/footer branding used in single-tenant mode, e.g. `'assam'`, `'punjab'` or
   * `'rajasthan'`.
   * Resolved and validated in `src/shared/lib/branding`.
   */
  BRANDING_PROFILE?: string
}

// Extend Window interface to include APP_CONFIG
declare global {
  interface Window {
    APP_CONFIG?: AppConfig
  }
}

/**
 * Get runtime configuration with fallback values
 * @returns Runtime configuration object
 */
export const getRuntimeConfig = (): AppConfig => {
  return {
    API_BASE_URL: (() => {
      const url = window.APP_CONFIG?.API_BASE_URL
      if (!url && typeof process !== 'undefined' && process.env.NODE_ENV === 'development') {
        console.warn('[Config] APP_CONFIG.API_BASE_URL is not set. API calls will fail.')
      }
      return url ?? ''
    })(),
    SINGLE_TENANT_MODE: window.APP_CONFIG?.SINGLE_TENANT_MODE ?? false,
    // Deliberately no fallback: an absent block is the "analytics off" signal.
    FIREBASE: window.APP_CONFIG?.FIREBASE,
    CAPTCHA_ENABLED: window.APP_CONFIG?.CAPTCHA_ENABLED ?? false,
    RECAPTCHA_SITE_KEY: window.APP_CONFIG?.RECAPTCHA_SITE_KEY ?? '',
    DEFAULT_AVERAGE_MEMBERS_PER_HOUSEHOLD: window.APP_CONFIG?.DEFAULT_AVERAGE_MEMBERS_PER_HOUSEHOLD,
    DEFAULT_WATER_NORM_LITERS_PER_PERSON_PER_DAY:
      window.APP_CONFIG?.DEFAULT_WATER_NORM_LITERS_PER_PERSON_PER_DAY,
    ANALYTICS_SCHEME_STATUS_CRITICAL_AFTER_DAYS:
      window.APP_CONFIG?.ANALYTICS_SCHEME_STATUS_CRITICAL_AFTER_DAYS,
    MAP_LEGEND_THRESHOLD_GTE_90: window.APP_CONFIG?.MAP_LEGEND_THRESHOLD_GTE_90,
    MAP_LEGEND_THRESHOLD_GTE_70: window.APP_CONFIG?.MAP_LEGEND_THRESHOLD_GTE_70,
    MAP_LEGEND_THRESHOLD_GTE_50: window.APP_CONFIG?.MAP_LEGEND_THRESHOLD_GTE_50,
    MAP_LEGEND_THRESHOLD_GTE_30: window.APP_CONFIG?.MAP_LEGEND_THRESHOLD_GTE_30,
    MAP_LEGEND_THRESHOLD_GTE_0: window.APP_CONFIG?.MAP_LEGEND_THRESHOLD_GTE_0,
    SHOW_NATIONAL_SUPPLY_OUTAGE_CHARTS:
      window.APP_CONFIG?.SHOW_NATIONAL_SUPPLY_OUTAGE_CHARTS ?? false,
    SHOW_STAFF_OVERVIEW_SUPPLY_OUTAGE_CHARTS:
      window.APP_CONFIG?.SHOW_STAFF_OVERVIEW_SUPPLY_OUTAGE_CHARTS ?? false,
    SHOW_STAFF_OVERVIEW_NON_SUBMISSION_CHARTS:
      window.APP_CONFIG?.SHOW_STAFF_OVERVIEW_NON_SUBMISSION_CHARTS ?? false,
    DEFAULT_DASHBOARD_DURATION: {
      DAYS: window.APP_CONFIG?.DEFAULT_DASHBOARD_DURATION?.DAYS ?? 1,
      ALLOWED_DAYS: window.APP_CONFIG?.DEFAULT_DASHBOARD_DURATION?.ALLOWED_DAYS ?? [1, 7, 30],
    },
    // Deliberately no fallback: an absent key means "every language".
    ENABLED_LANGUAGES: window.APP_CONFIG?.ENABLED_LANGUAGES,
    // Fallback is applied by the branding module, which knows the valid profiles.
    BRANDING_PROFILE: window.APP_CONFIG?.BRANDING_PROFILE,
  }
}

/**
 * Get the API base URL from runtime configuration
 * @returns API base URL string
 */
export const getApiBaseUrl = (): string => {
  return getRuntimeConfig().API_BASE_URL
}
