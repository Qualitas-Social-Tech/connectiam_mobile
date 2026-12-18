# Push Notifications Setup Guide

This guide explains how to properly setup push notifications in your Capacitor application for both iOS and Android platforms.

## Prerequisites

Make sure you have the following Capacitor plugins installed:

```bash
npm install @capacitor/push-notifications @capacitor/device
```

## Android Setup

1. **Firebase Configuration**:
   - Create a Firebase project at [firebase.google.com](https://firebase.google.com)
   - Add your Android app to Firebase project (use your app's package name)
   - Download the `google-services.json` file and place it in the `android/app/` directory
   - Run `npx cap sync android` to ensure changes are synchronized

2. **AndroidManifest.xml Configuration**:
   - Open `android/app/src/main/AndroidManifest.xml`
   - Add the notification icon metadata inside the `<application>` tag:

   ```xml
   <meta-data
     android:name="com.google.firebase.messaging.default_notification_icon"
     android:resource="@mipmap/notification_icon" /> <!-- Create this icon -->
   
   <meta-data
     android:name="com.google.firebase.messaging.default_notification_channel_id"
     android:value="@string/default_notification_channel_id" />
   ```

3. **Create Notification Icon**:
   - Create a notification icon with a transparent background and white foreground
   - Use Android Studio's Image Asset Studio to generate the icon
   - Place the icon in the appropriate mipmap directories

4. **Channel Configuration**:
   - Create a notification channel in the MainActivity.java file or use the Capacitor API in your Vue component

## iOS Setup

1. **Enable Push Notification Capability**:
   - Open Xcode
   - Select your project in the Project Navigator
   - Select your app target
   - Go to "Signing & Capabilities"
   - Click the "+" button and add "Push Notifications" capability
   - Also add "Background Modes" capability and check "Remote notifications"

2. **Update AppDelegate.swift**:
   - Open `ios/App/App/AppDelegate.swift`
   - Add the following methods to handle push notifications:

   ```swift
   func application(_ application: UIApplication, didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data) {
     NotificationCenter.default.post(name: .capacitorDidRegisterForRemoteNotifications, object: deviceToken)
   }

   func application(_ application: UIApplication, didFailToRegisterForRemoteNotificationsWithError error: Error) {
     NotificationCenter.default.post(name: .capacitorDidFailToRegisterForRemoteNotifications, object: error)
   }
   ```

3. **Create an APNS Certificate**:
   - Go to the Apple Developer Portal
   - Navigate to "Certificates, Identifiers & Profiles"
   - Create or use an existing App ID with Push Notifications enabled
   - Generate an Apple Push Notification service SSL certificate
   - Download and install the certificate on your development machine
   - Export the certificate as a .p12 file for your push notification server

## Frontend Implementation

The Vue component `NotificationSettingsToggle.vue` handles:

1. Requesting push notification permissions
2. Registering the device with the Capacitor Push Notifications API
3. Sending the device token to the backend
4. Toggling push notifications on/off

## Backend Implementation

Ensure your backend is configured to:

1. Store FCM tokens (Android) and APNS tokens (iOS)
2. Send push notifications through Firebase Cloud Messaging for Android
3. Send push notifications through Apple Push Notification Service for iOS

## Testing Push Notifications

1. **Android**:
   - Use Firebase Console to send test messages to your device
   - Test with both foreground and background modes

2. **iOS**:
   - Use Apple's Push Notification Service testing tools
   - Test with both foreground and background modes

## Troubleshooting

- If notifications don't appear on Android, check the notification icon configuration
- For iOS, verify that APNS certificates are correctly set up
- Make sure the device tokens are correctly sent to and stored in your backend
- Check your backend logs for any errors when sending notifications
- Use debug mode to check if your device is receiving notifications but not displaying them 