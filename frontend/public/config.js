// Runtime configuration
// This file can be replaced at deployment time
// to configure the application without rebuilding

window.APP_CONFIG = {
  API_BASE_URL: 'https://jalsoochak.beehyv.com',
  SINGLE_TENANT_MODE: false,
  CAPTCHA_ENABLED: false,
  RECAPTCHA_SITE_KEY: '',
  DEFAULT_AVERAGE_MEMBERS_PER_HOUSEHOLD: 5,
  DEFAULT_WATER_NORM_LITERS_PER_PERSON_PER_DAY: 55,
  ANALYTICS_SCHEME_STATUS_CRITICAL_AFTER_DAYS: 5,
  MAP_LEGEND_THRESHOLD_GTE_90: 90,
  MAP_LEGEND_THRESHOLD_GTE_70: 70,
  MAP_LEGEND_THRESHOLD_GTE_50: 50,
  MAP_LEGEND_THRESHOLD_GTE_30: 30,
  MAP_LEGEND_THRESHOLD_GTE_0: 0,
  // The national page's outage row. A tenant shows outage charts only through its DASHBOARD_LAYOUT.
  SHOW_NATIONAL_SUPPLY_OUTAGE_CHARTS: false,
  SHOW_STAFF_OVERVIEW_SUPPLY_OUTAGE_CHARTS: false,
  SHOW_STAFF_OVERVIEW_NON_SUBMISSION_CHARTS: false,
  DEFAULT_DASHBOARD_DURATION: {
    DAYS: 1,
    ALLOWED_DAYS: [1, 7, 30],
  },
  // Languages offered in the language switcher: any of 'en', 'hi', 'as', 'pa'. English is always
  // kept as the fallback. Omit the key to offer every language the app ships.
  ENABLED_LANGUAGES: ['en', 'hi', 'as'],
  // State branding of the dashboard header and footer in single-tenant mode: 'assam', 'punjab'
  // or 'rajasthan'. Absent or unknown values fall back to 'assam' with a console warning, so
  // every non-Assam deployment must set it. Ignored in multi-tenant mode.
  BRANDING_PROFILE: 'assam',
  // Enables GA4 analytics and the footer visitor counter. Leave commented out on dev and
  // staging: without it no events are sent, no visitor is counted, and the Firebase SDK is
  // never downloaded. Uncomment only in the production config.js.
  //
  // This apiKey ships to every browser, so it is a public identifier, not a secret — but it
  // is also the key the visitor counter writes Firestore with. Before enabling it in
  // production, restrict it in the Google Cloud console to the production origins only and
  // to the Firebase APIs this app actually calls (Analytics + Firestore). Never reuse it for
  // Maps/Places or any other billed Google API.
  // FIREBASE: {
  //   apiKey: 'AIzaSyApBmrfGSe65r2LeqULrj7X1S1vE1uLS6I',
  //   authDomain: 'jalsoochak-dashboard-assam.firebaseapp.com',
  //   projectId: 'jalsoochak-dashboard-assam',
  //   storageBucket: 'jalsoochak-dashboard-assam.firebasestorage.app',
  //   messagingSenderId: '808570519648',
  //   appId: '1:808570519648:web:1db8fc092dfb78e7f70305',
  //   measurementId: 'G-ZVV8XJLMEJ',
  // },
}
