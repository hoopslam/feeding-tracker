# Prototype signing key

`debug.keystore` signed the sideload APKs from 1.0.0 onward. It is the public React Native debug key (alias `androiddebugkey`, store password `android`, key password `android`), kept here so a new machine signs updates with the same key.

Certificate SHA-1: `5E:8F:16:06:2E:A3:CD:2C:4A:0D:54:78:76:BA:A6:F3:8C:AB:F6:25`

Certificate SHA-256: `FA:C6:17:45:DC:09:03:78:6F:B9:ED:E6:2A:96:2B:39:9F:73:48:F0:BB:6F:89:9B:83:32:66:75:91:03:3B:9C`

This key is for personal sideloading only. It is not a Play Store upload key. `plugins/withReleaseDebugSigning.js` copies it into the generated `android/` project at prebuild and signs the release APK with it. An update then installs over the existing app and keeps the SQLite database.

Do not replace this file. A different key forces an uninstall, and that uninstall deletes the log.
