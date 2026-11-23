#!/usr/bin/env bash
# Generates the android/ios runner folders (not included in the zip) and applies the settings InterioX needs.
set -e
cd "$(dirname "$0")"
flutter create . --project-name interiox_mobile --org in.interiox --platforms=android,ios
MAN=android/app/src/main/AndroidManifest.xml
if ! grep -q 'android.permission.INTERNET' "$MAN"; then
  perl -0pi -e 's#<application#<uses-permission android:name="android.permission.INTERNET"/>\n    <application#' "$MAN"
fi
if ! grep -q 'usesCleartextTraffic' "$MAN"; then
  # allows http://10.0.2.2:5000 during development. Remove this for production (use https).
  perl -0pi -e 's#<application(?=\s)#<application android:usesCleartextTraffic="true"#' "$MAN"
fi
PLIST=ios/Runner/Info.plist
if [ -f "$PLIST" ] && command -v /usr/libexec/PlistBuddy >/dev/null; then
  /usr/libexec/PlistBuddy -c "Add :NSCameraUsageDescription string 'Take a photo of your room for AI redesign.'" "$PLIST" 2>/dev/null || true
  /usr/libexec/PlistBuddy -c "Add :NSPhotoLibraryUsageDescription string 'Choose a room photo for AI redesign.'" "$PLIST" 2>/dev/null || true
  /usr/libexec/PlistBuddy -c "Add :NSAppTransportSecurity dict" "$PLIST" 2>/dev/null || true
  /usr/libexec/PlistBuddy -c "Add :NSAppTransportSecurity:NSAllowsLocalNetworking bool true" "$PLIST" 2>/dev/null || true
fi
flutter pub get
echo "Done. Run:  flutter run   (Android emulator reaches the backend at http://10.0.2.2:5000 automatically)"
echo "Physical phone: flutter run --dart-define=API_BASE_URL=http://<your-pc-lan-ip>:5000/api/v1"
