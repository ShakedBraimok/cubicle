# Signing and notarizing the Mac app

Without this, macOS shows *"Cubicle" cannot be opened because the developer cannot be verified* and users must allow the app in System Settings. With it, Cubicle opens like any other app.

The release workflow is ready: as soon as the six secrets below exist, every Mac build is signed with your Developer ID and notarized by Apple. Until then it gets an ad-hoc signature.

## 1. Join the Apple Developer Program

- Go to [developer.apple.com/programs/enroll](https://developer.apple.com/programs/enroll/) and enroll, as an individual or as an organization. It costs 99 USD a year.
- An organization needs a D-U-N-S number, and the app will show the company name. As an individual, the app shows your own name.
- Approval usually takes from a few hours to two days.

## 2. Create a Developer ID Application certificate (on a Mac)

Only the account holder can create this certificate.

1. Open **Keychain Access** › menu **Keychain Access › Certificate Assistant › Request a Certificate From a Certificate Authority**. Enter your email and name, choose **Saved to disk**, and save the `.certSigningRequest` file.
2. Go to [developer.apple.com/account/resources/certificates](https://developer.apple.com/account/resources/certificates/list), click **+**, choose **Developer ID Application** (not *Apple Distribution*, which is for the App Store), and upload the request file.
3. Download the `.cer` file and double-click it. It is added to Keychain Access.

## 3. Export it for GitHub

1. In Keychain Access, open **My Certificates** and find *Developer ID Application: Your Name (TEAMID)*.
2. Expand it, right-click the key under it, and choose **Export**. Save it as `certificate.p12` and set a password.
3. In Terminal, turn it into text:
   ```bash
   openssl base64 -A -in certificate.p12 -out certificate-base64.txt
   ```
4. The certificate's full name is your signing identity. To see it:
   ```bash
   security find-identity -v -p codesigning
   ```
   Copy the text in quotes, for example `Developer ID Application: Jane Doe (AB12CD34EF)`.

## 4. Create an app-specific password for notarization

1. Go to [account.apple.com](https://account.apple.com) › **Sign-In and Security › App-Specific Passwords**, and create one named `Cubicle notarization`.
2. Find your **Team ID** on [developer.apple.com/account](https://developer.apple.com/account) under **Membership details**.

## 5. Add six secrets to GitHub

In the repository: **Settings › Secrets and variables › Actions › New repository secret**.

| Secret | Value |
| --- | --- |
| `APPLE_CERTIFICATE` | the whole content of `certificate-base64.txt` |
| `APPLE_CERTIFICATE_PASSWORD` | the password you set when exporting the `.p12` |
| `APPLE_SIGNING_IDENTITY` | for example `Developer ID Application: Jane Doe (AB12CD34EF)` |
| `APPLE_ID` | the email of your Apple account |
| `APPLE_PASSWORD` | the app-specific password from step 4 (not your Apple password) |
| `APPLE_TEAM_ID` | your Team ID, for example `AB12CD34EF` |

Then delete `certificate.p12` and `certificate-base64.txt` from your computer, or keep them somewhere safe.

## 6. Release

Run **Actions › Release › Run workflow**. Start with *publish* off: the macOS jobs should print *Signing with the Developer ID and notarizing.* The first notarization can take a while. When it passes, run it again with *publish* on.

To check a downloaded app on a Mac:

```bash
spctl -a -vvv /Applications/Cubicle.app
```

It should say `accepted` and `source=Notarized Developer ID`.

Source: [Tauri's macOS code signing guide](https://v2.tauri.app/distribute/sign/macos/).
