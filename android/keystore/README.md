# Release signing key

`petek.jks.enc` is the app's release keystore, encrypted with AES-256 (openssl, PBKDF2, 200k
iterations). It is useless without its password, which lives only in the GitHub Actions secret
`ANDROID_KEYSTORE_PASSWORD` (the same password opens the keystore and its `petek` key).

The CI workflow (`.github/workflows/android.yml`) decrypts it into the runner's temp folder,
signs the APK and throws it away. Every APK is signed with the same key, so each new version
installs over the previous one, and `public/.well-known/assetlinks.json` (its SHA-256
fingerprint) lets invite links open the app.

Never commit the decrypted `.jks` or the password.
