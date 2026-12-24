const { AndroidConfig, withAndroidManifest } = require('expo/config-plugins');

// Android 16+ ignores the landscape lock on tablets, except for apps declared as games.
module.exports = (config) =>
  withAndroidManifest(config, (mod) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(mod.modResults);
    app.$['android:appCategory'] = 'game';
    return mod;
  });
