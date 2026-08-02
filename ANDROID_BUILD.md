# Android Build Guide — Squawk King IA

**App ID:** com.jp3aviation.squawkking  
**Company:** JP3 Aviation

## Prerequisites
- Node.js 20+
- Android Studio (latest stable)
- JDK 17+
- Android SDK API 34+

## First-time setup
```bash
npm install
npm run android:sync    # builds web app + syncs to android/
npm run android:open    # opens Android Studio
```

## Build a release APK/AAB
In Android Studio:
1. Build → Generate Signed Bundle / APK
2. Choose **Android App Bundle (.aab)** for Play Store
3. Create or select your keystore
4. Build type: **release**

## Environment variables (.env)
```
VITE_REVENUECAT_API_KEY=<your RevenueCat Android public key>
```

## RevenueCat setup
1. Create a RevenueCat project at app.revenuecat.com
2. Add Android app with package `com.jp3aviation.squawkking`
3. Create entitlements: `pro`, `enterprise`
4. Create products matching your Google Play subscription IDs
5. Add the public SDK key to VITE_REVENUECAT_API_KEY

## Google Play deployment
1. Upload the .aab to Google Play Console
2. Create a new app with package name `com.jp3aviation.squawkking`
3. Set up subscriptions in Play Console matching RevenueCat product IDs
4. Complete store listing with screenshots from the web app
