---
name: kkandroid-security
description: "Harden Android code: exported components, intents, PendingIntent, ContentProvider, broadcasts, permissions, JNI. Use when writing or reviewing any of these."
---

# Android security

Android expansion of `kkreview` and the KnifelfSkill security floor. Reviewing: check each "Never" and "Must" item. Fixing: one spot at a time, each with a test that reproduces the issue.

## 1. Intents and components

**Never**

- Launch nested Intents from untrusted sources unvalidated (Intent redirection). Verify the resolved component's package and class are allowlisted and strip URI grant flags.
- Use sticky broadcasts `sendStickyBroadcast`.
- Assume an exported component is safe because it "runs on a background thread" or "has checks inside".
- Expose sensitive features (SSO, payment) via components without signature-level permission.
- Handle a new Intent in `onNewIntent` without the same security checks as `onCreate`.
- Create a mutable `PendingIntent` without an explicit component on the underlying Intent.
- Build ContentProvider query selection by string concatenation.
- Use `Binder.getCallingUid()` in `BroadcastReceiver.onReceive` to identify the sender (returns your own UID). API 34+: `getSentFromUid()`/`getSentFromPackage()` work, but only if the sender opted in with `BroadcastOptions.setShareIdentityEnabled(true)`.

**Must**

- Components not meant for external calls set `android:exported="false"` explicitly.
- Same-developer app communication: protect exported components with a custom permission with `protectionLevel="signature"`.
- Validate all incoming extras; handle missing params gracefully, no crash.
- System events rely on protected broadcasts; custom broadcasts protected by signature permission; dynamically registered receivers use `ContextCompat.registerReceiver(..., RECEIVER_NOT_EXPORTED)` (AndroidX Core 1.9.0+). Core's own manifest declares the signature permission `${applicationId}.DYNAMIC_RECEIVER_NOT_EXPORTED_PERMISSION` that enforces it below API 33: confirm it is in the merged manifest instead of declaring it again.
- In `onNewIntent()`, `setIntent(newIntent)` before handling.
- `PendingIntent` defaults to `FLAG_IMMUTABLE`.
- Exported ContentProviders set `readPermission` and `writePermission`; queries/updates use parameterized selection.
- Exported AIDL/Messenger services verify caller signing cert on every call (in a Messenger `Handler` the caller is `Message.sendingUid`, not `Binder.getCallingUid()`).
- With AndroidX Core 1.9.0+, sanitize forwarded Intents with `IntentSanitizer`.

## 2. Permissions and caller identity

**Never**

- Identify the caller from package names in Intent extras (`calling_package`, `sender`); spoofable.
- Authenticate broadcast/IPC senders with `PendingIntent.getCreatorPackage()`/`getCreatorUid()`.
- Add a manifest permission but keep the spoofable extras check.
- Use `checkCallingOrSelfPermission()`/`enforceCallingOrSelfPermission()` in externally called methods (local calls or lost calling identity degrade to checking your own permission).
- Use deprecated `signatureOrSystem`.
- Keep wildcard grants like `<grant-uri-permission android:pathPrefix="/" />` or empty prefix.
- Re-request endlessly after denial; request foreground and background location together; cache permission state in memory fields.

**Must**

- Authenticate callers via `Binder.getCallingUid()` plus signing cert (`PackageManager.hasSigningCertificate`, API 28+; below that `getPackagesForUid` plus comparing `GET_SIGNATURES`). It returns the remote UID only during a Binder call; in `onStartCommand()`, `onBind()` it returns your own UID — reject that case.
- Method-level checks with `enforceCallingPermission()`/`checkCallingPermission()` on data-modifying AIDL methods.
- Partner apps: `signature|knownSigner` (API 31+) with declared cert digests.
- Split read/write permissions: declare signature-level `<permission>` at `<manifest>` root.
- URI grants: keep `grantUriPermissions="true"` but scope to a specific subpath (e.g. `/shared/`), or grant per-URI at runtime.
- Runtime permission flow: `checkSelfPermission` first; if `shouldShowRequestPermissionRationale` is true, show rationale and request from its "Continue" button; use `ActivityResultContracts.RequestPermission()`; on permanent denial, guide to `Settings.ACTION_APPLICATION_DETAILS_SETTINGS`.
- Check permission dynamically before each operation; wrap protected system API calls in `try/catch SecurityException` (one-time grants can be revoked anytime).
- Prefer permission-free options: Photo Picker (`PickVisualMedia`) instead of storage permission; request foreground location, then background location separately after grant.

## 3. JNI and native code

**Never**

- Store `JNIEnv*`, local `jobject`, `jclass` in statics or use them across threads.
- Pass raw bytes from files/network straight to `NewStringUTF()` (sanitize to valid Modified UTF-8 first).
- Hardcode keys, passwords, salts in C/C++.
- Let C++ exceptions cross the `JNIEXPORT` boundary.

**Must**

- Declare `external`/`native` methods `private`, wrapped by a public method validating input (non-null, length > 0, upper bound).
- Native side checks arrays non-null and length valid; copy with `GetByteArrayRegion` into own buffer; with `GetByteArrayElements`, check return and always `Release`.
- After each JNI call check `ExceptionCheck()` and null returns; on error release buffers and local refs before returning; `DeleteLocalRef` local refs in loops promptly.
- Cache `JavaVM*` (in `JNI_OnLoad`); promote long-held objects to global refs guarded by a lock; code possibly running on non-Java threads checks `GetEnv` and attaches the thread.
- Kotlin/Java members accessed reflectively from JNI get `@Keep` or an R8 rule (see `kkandroid-r8`).

## Report format

Each item: security category — risk (component hijack, data leak, privilege escalation, etc.) — `file:line` — concrete attack scenario — key fix code or manifest snippet — how to verify.

## Source

Distilled from [android/skills](https://github.com/android/skills) `security/android-intent-security`, `security/android-permissions-security`, `security/android-jni-security` (Google LLC, Apache-2.0), rewritten.
