# Build & Install Guide

---

## Which build type should I use?

| Situation | Build type |
|---|---|
| Actively coding and testing changes | Development |
| Using the app away from your computer | Preview |
| Submitting to the Play Store | Production |

**Important:** The dev build requires `npx expo start` to be running on your computer — without it the app just shows a connection screen and won't load. Use a preview build when you want to use the app normally away from your desk.

Since both build types share the same package name, you can only have one installed at a time. Uninstall one before installing the other.

---

## Part A — Development Build (live reload while coding)

Use this when actively coding. Code changes hot-reload to your phone instantly without rebuilding.

### A1. Build the dev client APK (one-time, ~15 min)

```bash
eas build --platform android --profile development
```

Download and install it on your phone via ADB (see Parts C, D, E below).

> You only need to rebuild the dev client when you change `app.json` or add a new native package.

### A2. Start the dev server

```bash
npx expo start
```

A QR code will appear in the terminal.

### A3. Connect your phone

1. Make sure your phone and computer are on the **same WiFi network**
2. Open the app on your phone — it shows a connection screen
3. **Scan the QR code** shown in the terminal with your phone's camera (or the in-app scanner)
4. The app loads and is now connected — save any file and it hot-reloads instantly

> Each coding session: just run `npx expo start` and scan the QR code. No rebuilding needed.

---

## Part B — Preview Build (standalone APK for testing)

Use this when you want a self-contained APK that doesn't need a dev server — e.g. to test on the go or share with someone.

### B1. Build

```bash
eas build --platform android --profile preview
```

- Takes ~5–15 minutes on Expo's servers
- When it finishes, the terminal prints a download URL — or find it later at:
  **https://expo.dev** → your project → Builds

### B2. Download the APK

Option A — from the terminal URL:
```bash
curl -L "<url from terminal>" -o app.apk
```

Option B — from the Expo dashboard:
1. Go to https://expo.dev
2. Your project → **Builds**
3. Click the latest build → **Download**

---

## Part C — Enable ADB on your phone (one-time setup)

### Enable Developer Options
1. **Settings → About phone**
2. Tap **Build number** 7 times until "You are now a developer" appears

### Enable Wireless Debugging (Android 11+)
1. **Settings → Developer options → Wireless debugging** → toggle ON
2. Tap **Wireless debugging** to open its settings page — keep this open

---

## Part D — Pair your computer to your phone (first time only)

1. On your phone: **Wireless debugging → Pair device with pairing code**
   - Phone shows an IP address, port (e.g. `192.168.1.5:37000`), and a 6-digit code
2. On your computer:
   ```bash
   adb pair 192.168.1.5:37000
   ```
3. Enter the 6-digit code when prompted
4. You should see: `Successfully paired`

> Both devices must be on the same WiFi network.
> You only need to do this once per computer.

---

## Part E — Connect via ADB and install

### Connect
After pairing, the Wireless Debugging screen shows a second IP:port for connecting (different from the pairing port).

```bash
adb connect 192.168.1.5:41234
```

Verify:
```bash
adb devices
```

> Re-run `adb connect` each session (after phone reboot or WiFi change). The port changes each time.

### Install

```bash
adb install -r app.apk
```

If it fails due to a signature mismatch (e.g. switching between dev and preview builds):
```bash
adb uninstall com.philoxnard.hbmwalkinggame
adb install app.apk
```

---

## Quick reference

**Daily dev workflow:**
```bash
npx expo start        # start dev server, scan QR code on phone
```

**New standalone build:**
```bash
eas build --platform android --profile preview
curl -L "<build url>" -o app.apk
adb connect <ip>:<port>
adb install -r app.apk
```

**Rebuild dev client** (only when app.json or native packages change):
```bash
eas build --platform android --profile development
adb connect <ip>:<port>
adb install -r dev-build.apk
```
