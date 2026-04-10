# Tutor

TypeScript mobile starter built with Svelte, Vite, and Capacitor for Android.

## Stack

- Svelte 5
- TypeScript
- Vite 8
- Capacitor 8
- Android Studio for native builds and device deployment

## Scripts

- `npm run dev` starts the browser dev server
- `npm run dev:host` exposes the dev server on your local network
- `npm run build` builds the web app into `dist`
- `npm run android:sync` builds the web app and syncs it into `android`
- `npm run android:open` opens the Android project in Android Studio
- `npm run android:run` builds the web app and asks Capacitor to run Android

## Dropbox Sync For `nouns.md`

The app can upload and download the current vocabulary tables to Dropbox.

Setup:

1. Create a Dropbox app at the Dropbox developer console.
2. Give the app `files.content.read` and `files.content.write` permissions.
3. Add a redirect URI that matches your browser app URL exactly.
4. Use the app in browser mode with OAuth code flow.
5. Put your app key in `.env.local`:

```bash
VITE_DROPBOX_APP_KEY=your_dropbox_app_key
```

For local Vite development, the redirect URI is usually:

```text
http://localhost:5173
```

Notes:

- The sync panel uploads `nouns.md`, `verbs.md`, and `particles.md`.
- Download replaces the currently loaded entries for those categories.
- Auto-Sync uploads changes after local progress updates when Dropbox is connected.
- This integration is browser-oriented. Native Capacitor OAuth redirects would need extra mobile deep-link setup.

## First Android test

1. Install Android Studio and the Android SDK if they are not already installed.
2. Connect your Android phone with USB debugging enabled, or start an emulator.
3. Run `npm run android:sync`.
4. Run `npm run android:open`.
5. In Android Studio, let Gradle finish syncing, then press Run.

## Notes

- Capacitor is configured to package the Vite `dist` folder.
- The current Android app id is `com.example.tutor`.
- If you want live reload later, start with `npm run dev:host` and point Capacitor at that server during development.
