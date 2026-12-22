# Signing the Mac app (no "unverified developer" warning)

With these five repository secrets set, every Mac build is signed with your Developer ID and
sent to Apple to be checked (notarised), so the `.dmg` opens with a plain double-click. Without
them the build still works, but macOS warns the first time.

You need: a Mac, and a paid Apple Developer Program membership (US$99/year,
developer.apple.com/programs). About 15 minutes once the membership is approved.

## 1. Make the certificate (on your Mac)
1. Open **Keychain Access** → menu **Keychain Access → Certificate Assistant → Request a
   Certificate From a Certificate Authority…**. Enter your email and name, choose **Saved to
   disk**, Continue. You get `CertificateSigningRequest.certSigningRequest`.
2. Go to **developer.apple.com/account/resources/certificates** → **+** → **Developer ID
   Application** → Continue → upload that file → Download the `.cer`.
3. Double-click the `.cer` so it goes into Keychain Access (login keychain).
4. In Keychain Access → **My Certificates**, right-click **Developer ID Application: …** →
   **Export…** → save as `krasis.p12` and set a password (this is `MAC_CERT_PASSWORD`).
5. In Terminal: `base64 -i ~/Desktop/krasis.p12 | pbcopy` (adjust the path). Your clipboard now
   holds `MAC_CERT_P12_BASE64`.

## 2. App-specific password and Team ID
- **appleid.apple.com** → Sign-In and Security → **App-Specific Passwords** → **+** → name it
  "Krasis notarise" → copy it (this is `APPLE_APP_SPECIFIC_PASSWORD`).
- **developer.apple.com/account** → **Membership details** → **Team ID** (10 characters).

## 3. Add them to GitHub
GitHub → the `krasis-one` repository → **Settings → Secrets and variables → Actions → New
repository secret**, one at a time:

| Name | Value |
|---|---|
| `MAC_CERT_P12_BASE64` | the clipboard from step 1.5 |
| `MAC_CERT_PASSWORD` | the password from step 1.4 |
| `APPLE_ID` | the email you sign in to Apple with |
| `APPLE_APP_SPECIFIC_PASSWORD` | from step 2 |
| `APPLE_TEAM_ID` | from step 2 |

Secrets are encrypted by GitHub and never shown in build logs.

## 4. Build
**Actions → Desktop apps → Run workflow**, version e.g. `1.0.2`. Apple's check adds 5–15 minutes.
The Mac job ends with a Gatekeeper check (`spctl`) that fails the build if macOS would still
warn, so a release only appears if the app really opens cleanly.

Then delete `krasis.p12` from your Desktop (it stays safely in your Keychain).
