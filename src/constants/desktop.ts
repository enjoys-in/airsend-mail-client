// The AirSend apps for Windows and Android. Their releases are published on this repository, tagged desktop-v<version>,
// and their files keep their names, so links through the latest release always lead to the newest files.

const RELEASES = "https://github.com/enjoys-in/airsend-mail-client/releases/latest"

/** Release notes and every download. */
export const DESKTOP_RELEASE_URL = RELEASES

/** Starts the download of the Windows app (64-bit setup installer). */
export const WINDOWS_APP_URL = `${RELEASES}/download/airsend-mail-windows-x64-setup.exe`

/** Starts the download of the Android app (Android 8 or later, 64-bit phones). */
export const ANDROID_APP_URL = "https://github.com/enjoys-in/airsend-mail-client/releases/download/desktop-v2.12.1/airsend-mail-android-arm64.apk"
