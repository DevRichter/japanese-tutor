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
