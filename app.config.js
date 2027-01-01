// app.json holds the static config. This file only exists to inject the Google API key
// from an env var at config-evaluation time, so the real key never sits in a tracked
// file — see .env.example for where to put it locally.
module.exports = ({ config }) => ({
  ...config,
  android: {
    ...config.android,
    config: {
      googleMaps: {
        apiKey: process.env.GOOGLE_MAPS_API_KEY,
      },
    },
  },
  extra: {
    ...config.extra,
    // Place search (src/lib/place-search.ts) calls Google's Places API (New) from JS.
    // Defaults to the same key as the map; set GOOGLE_PLACES_API_KEY to use a separate one.
    // With no key, search falls back to OpenStreetMap (Nominatim).
    googlePlacesApiKey: process.env.GOOGLE_PLACES_API_KEY || process.env.GOOGLE_MAPS_API_KEY,
    // Google lets a key be restricted to Android apps *or* iOS apps, not both, so iPhone
    // builds need their own key: restricted to iOS apps with bundle ID
    // com.prakratikadekar.mymapapp, with Places API (New) enabled. Without it, search on
    // iPhone uses OpenStreetMap. (iOS maps are Apple Maps and need no Google key.)
    googlePlacesIosApiKey: process.env.GOOGLE_PLACES_IOS_API_KEY,
    // An Android-app-restricted key only accepts REST calls that identify the app by
    // package name + signing-cert SHA-1. This is the SHA-1 of android/app/debug.keystore
    // (React Native's public debug key — not a secret). A release build signed with a
    // different key needs its own SHA-1 here and on the key's restriction.
    androidCertSha1: process.env.ANDROID_CERT_SHA1 || '5E8F16062EA3CD2C4A0D547876BAA6F38CABF625',
  },
});
