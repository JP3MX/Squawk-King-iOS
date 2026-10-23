# Squawk King IA — iOS

Capacitor wrapper that publishes Squawk King IA to the App Store through TestFlight.

- Bundle ID: `com.jp3aviation.squawkking` (the existing Apple app identity; do not change it)
- The app loads the live V2 site (`SQUAWK_APP_URL`, default `https://web-production-5a733.up.railway.app`).
  **This repo contains no website and no backend.** Web changes ship by deploying
  `JP3MX/Squawk-King-V2.0`, not by rebuilding the app.
- `frontend/native-storekit` adds Apple in-app purchases. It calls `/api/billing/apple/*` on the V2 site,
  so the V2 Apple billing backend must be deployed before a StoreKit build is released.

## Building

Builds run on a macOS runner; no Mac is needed. Actions -> **iOS TestFlight** -> Run workflow.
Leave `upload_testflight` off for a compile-only check. Turn it on to sign and upload to TestFlight.

Build numbers are `github.run_number + 100`, because builds 1-12 were uploaded from the previous repository.

## Signing (never commit these)

Signing is Apple cloud-managed, using an App Store Connect API key stored as GitHub secrets
in the `testflight` environment:

| Secret | What it is |
| --- | --- |
| `ASC_KEY_ID` | API key ID |
| `ACS_ISSUER_ID` | Issuer ID |
| `APPLE_TEAM_ID` | Apple Developer team ID |
| `ACS_KEY_P8_BASE64` | The `AuthKey_<ID>.p8` file, base64 encoded |

The workflow masks these in logs and writes the key only to the runner's temporary disk.
`frontend/.env.production` and the workflow variables hold public addresses only.

## History

This repository began as a copy of the `peoples-choice-ios` branch of `JP3MX/jp3aviation`
(history preserved). The `ios-only` change removed the unrelated Python backend, Android project and
deploy configs.
