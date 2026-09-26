# Squawk King IA — People's Choice Android Release

Android package: `com.jp3aviation.squawkking`

This is the same published Squawk King IA / People's Choice app already live on Google Play. Google Play package names cannot be changed or reused after publication, so this repo must keep targeting `com.jp3aviation.squawkking` — never `com.jp3aviation.peopleschoice` (a package name briefly used here in error; it was never the one actually published).

## Required private configuration

### Production backend

The checked-in `frontend/.env.production` points to the People's Choice backend:
`https://backend-production-81bd5.up.railway.app`. This is a public address, not a secret.
The Android workflow uses the same default. A `REACT_APP_BACKEND_URL` environment
variable (or GitHub repository variable) can override it when the backend moves.
`npm run build` rejects missing, insecure, placeholder, private-host, and malformed
addresses before compiling, rather than shipping a runtime startup error.

The Railway backend requires `MONGO_URL`, `DB_NAME`, `JWT_SECRET`, and
`OPENAI_API_KEY`. AI troubleshooting uses the official OpenAI client; it no
longer depends on the private Emergent Python package chain that previously
blocked production builds.

### Release signing

Never commit the keystore, passwords, or `frontend/android/keystore.properties`.

Create `frontend/android/keystore.properties` locally:

```properties
storeFile=../YOUR_RELEASE_KEY.keystore
storePassword=YOUR_STORE_PASSWORD
keyAlias=YOUR_KEY_ALIAS
keyPassword=YOUR_KEY_PASSWORD
```

The path is resolved from `frontend/android/app`. A keystore saved directly in `frontend/android` therefore uses `../filename.keystore`.

Back up the original upload keystore and passwords in at least two secure locations. Losing the upload key can block future releases unless Play App Signing key-reset procedures are available.

## Verified release build

From `frontend`:

```bash
npm ci
npm run build
npx cap sync android
cd android
./gradlew clean testReleaseUnitTest bundleRelease
jarsigner -verify -verbose -certs app/build/outputs/bundle/release/app-release.aab
```

On Windows, use `gradlew.bat`.

Upload only:

`frontend/android/app/build/outputs/bundle/release/app-release.aab`

Do not upload the verification artifact to production. Verification mode uses a disposable signing key. Both build modes now use the real People's Choice backend by default; production additionally checks backend identity and database health before building.

### Production GitHub release build

The Android workflow now has two manual modes:

- `verification`: disposable CI key; proves the project builds and the AAB is signed.
- `production`: requires the real upload key and a real HTTPS backend; produces the Play-upload candidate.

Optional repository variable override (the checked-in production default is used otherwise):

- `REACT_APP_BACKEND_URL`

Set these GitHub Actions secrets:

- `ANDROID_KEYSTORE_BASE64` — base64-encoded permanent upload keystore
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEY_PASSWORD`

Then run **Android release verification** manually with `release_mode=production`. Production mode fails closed if the backend URL or any signing secret is missing. It also checks that the package stays `com.jp3aviation.squawkking` and rejects any regression back to the retired `com.jp3aviation.peopleschoice` ID.

For every subsequent Play release, increase `versionCode` in `frontend/android/app/build.gradle`. Never reuse a previously uploaded version code.

## Play Console completion

Before production submission:

- Enroll in Play App Signing and upload the AAB signed with the permanent upload key.
- Confirm the Play listing uses package `com.jp3aviation.squawkking`.
- Supply a real app icon, feature graphic, phone screenshots, short description, and full description.
- Publish the privacy policy at the production web route `/privacy`.
- Supply the external deletion URL `/account-deletion`.
- Complete Data Safety based on account, aircraft, chat, logbook, uploaded-file, billing, email, AI-provider, and diagnostic-log handling.
- Put reviewer credentials only in Play Console App access instructions. Rotate the old reviewer password because it previously existed in repository history.
- Complete Content rating, Ads declaration, Target audience, News/Health/Financial declarations as applicable.
- Verify live registration, login, password reset, account deletion, manual/media download, AI-response reporting, and subscription entitlement on a physical Android device.
- If the Play developer account is a personal account created after November 13, 2023, complete a closed test with at least 12 continuously opted-in testers for 14 days before applying for production access.
- Confirm Resend uses a production API key and verified sender domain.
- Confirm Stripe is live for the website. Direct Stripe purchase UI is disabled in the Android app to avoid an unapproved in-app alternative billing flow.

## Security controls included

- Markdown HTML is sanitized with DOMPurify.
- Protected downloads require an Authorization header; tokens are no longer placed in URLs.
- Cleartext Android traffic and Android backups are disabled.
- FileProvider is restricted to app-owned files and cache.
- Account deletion cancels the Stripe customer first, removes stored uploads, and deletes user-owned database records.
- Release tasks fail when signing configuration is absent or invalid.
- Reviewer credentials are no longer displayed or stored in current source files.
