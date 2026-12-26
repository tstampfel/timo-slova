# Timo

An offline Android tablet game that teaches children to handwrite Croatian letters and words. The child teaches Timo, a robot who lost all his letters.

Built with Expo SDK 58, React Native and TypeScript. The design is in [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## Set up (Mac)

1. Install Node 22 and [Android Studio](https://developer.android.com/studio) with the Android SDK.
2. Add to `~/.zshrc`, then open a new terminal:

   ```sh
   export ANDROID_HOME="$HOME/Library/Android/sdk"
   export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"
   export PATH="$PATH:$ANDROID_HOME/platform-tools"
   ```

3. Run `npm ci`.

## Run for development

Start an emulator or connect a device, then run `npm run android`. This builds a debug app that loads its code from the laptop.

## Install on a device over USB

The installed app works without the laptop. No store, EAS or Expo account is needed.

1. On the device, open Settings > About and tap **Build number** seven times. Then turn on **USB debugging** in Developer options.
   On a Samsung tablet, **Build number** is under Settings > About tablet > Software information. If USB debugging is greyed out or the install is blocked, turn off **Auto Blocker** under Security and privacy while you install, then turn it back on.
2. Connect the device with a USB cable that carries data and accept the prompt on its screen.
3. Check that `adb devices` lists it as `device`.
4. Run `npm run install:device` and pick the device.

The first build is slow; later ones are faster. Run the same command to update the app, also after adding or replacing voice recordings. Do not uninstall it first, because that deletes saved progress.

`install:device` does not read `app.json` again when `android/` already exists. So after a change to `app.json` or `plugins/`, also one that came with `git pull`, first regenerate the folder and check the result:

```sh
npx expo prebuild --platform android
(cd android && ./gradlew :app:processReleaseMainManifest)
grep -o 'allowBackup="[a-z]*"' android/app/build/intermediates/merged_manifest/release/processReleaseMainManifest/AndroidManifest.xml
```

The last command must print `allowBackup="false"`. If it does not, do not install. The next build is slow again.

Before each install, compare the signing certificate of the new build with this SHA-256 fingerprint. If it differs, stop and ask the owner; never uninstall.

```text
FA:C6:17:45:DC:09:03:78:6F:B9:ED:E6:2A:96:2B:39:9F:73:48:F0:BB:6F:89:9B:83:32:66:75:91:03:3B:9C
```

The build signs with the public Expo debug key in `android/`, so this shows its fingerprint before you install (if there is no `android/` yet, run `npx expo prebuild --platform android` first):

```sh
"$JAVA_HOME/bin/keytool" -list -v -keystore android/app/debug.keystore -storepass android | grep SHA256:
```

If the install fails because the signature is different (`INSTALL_FAILED_UPDATE_INCOMPATIBLE`), stop and ask the owner. Never uninstall the app or clear its data to get past it.

## A private magic word

1. Copy `content/private-word.example.json` to `content/private-word.json`. Git ignores this file, so the word stays on your laptop.
2. Write the word in it as a list of capital letters, at most 6; `LJ`, `NJ` and `DŽ` are one letter each. A word with a letter that is not offered yet builds, but it appears only when all its letters are finished.
3. Run `npm run install:device`. A mistake in the file stops the build; without the file there is no extra word.

## Prepare the tablet for a child

The app hides the navigation bar, but a swipe from the edge brings it back for a moment. These steps are for a Samsung tablet; menu names can differ between versions, so search in Settings if one is missing.

1. **Turn off the taskbar**, so the bar holds no app icons: Settings > Display > **Taskbar**, off.
2. **Turn off the palm swipe that takes a screenshot**: Settings > Advanced features > Motions and gestures. Otherwise a hand that slides over the screen can take pictures.
3. **Set a PIN** as the screen lock, if the tablet has none: Settings > Lock screen.
4. **Turn on app pinning**: Settings > Security and privacy > More security settings > **Allow apps to be pinned**, on. Leave **Lock tablet after unpinning** on, so that leaving Timo needs the PIN. In Croatian: Postavke > Sigurnost i privatnost > Više sigurnosnih postavki > **Dopusti prikvačivanje aplikacija** and **Zaključaj tablet nakon otkvačivanja**.
5. **Open Timo once**. If Android shows a message about viewing full screen, tap **Got it**; it comes only the first time.
6. **Pin Timo**: in Timo, swipe up from the bottom edge and open the recent apps. Tap the Timo icon above its picture, then **Pin this app** (**Prikvači ovu aplikaciju**), and confirm with **OK** (**U redu**).
7. Check that Timo still speaks while pinned.
8. **Set the media volume** to about 12 of 15, so Timo is loud enough.

To unpin, swipe up from the bottom edge and hold. The tablet locks itself, then enter the PIN. Pin Timo again after a restart.

Writing with the hand resting on the glass does not work: the tablet ignores all touches while it feels a palm. Put a folded dry cloth under the hand, or use a drawing glove that covers the little finger and the side of the hand. The cloth was tested, the glove was not.

## Checks

```sh
npm run lint
npm run typecheck
npm test
```

GitHub Actions runs the same checks on every pull request. `npm run format` fixes formatting.
