const { withAppBuildGradle, withGradleProperties } = require('expo/config-plugins');

// Signing credentials come from the environment at build time and are never written to disk here.
const RELEASE_SIGNING = `signingConfigs {
        release {
            if (System.getenv('CYPHER_KEYSTORE')) {
                storeFile file(System.getenv('CYPHER_KEYSTORE'))
                storePassword System.getenv('CYPHER_KEYSTORE_PASSWORD')
                keyAlias System.getenv('CYPHER_KEY_ALIAS')
                keyPassword System.getenv('CYPHER_KEYSTORE_PASSWORD')
            }
        }`;

module.exports = function withReleaseBuild(config) {
  config = withGradleProperties(config, (mod) => {
    const props = {
      'android.enableMinifyInReleaseBuilds': 'true',
      'android.enableShrinkResourcesInReleaseBuilds': 'true',
      'expo.useLegacyPackaging': 'true',
    };
    mod.modResults = mod.modResults.filter((item) => !(item.key in props));
    for (const [key, value] of Object.entries(props)) {
      mod.modResults.push({ type: 'property', key, value });
    }
    return mod;
  });
  return withAppBuildGradle(config, (mod) => {
    let gradle = mod.modResults.contents;
    if (!gradle.includes('CYPHER_KEYSTORE')) {
      const patched = gradle
        .replace('signingConfigs {', RELEASE_SIGNING)
        .replace(
          /(release\s*\{[^}]*?)signingConfig signingConfigs\.debug/,
          "$1signingConfig System.getenv('CYPHER_KEYSTORE') ? signingConfigs.release : signingConfigs.debug",
        );
      if (!patched.includes('? signingConfigs.release')) {
        throw new Error('Unable to configure release signing in app/build.gradle');
      }
      gradle = patched;
    }
    mod.modResults.contents = gradle;
    return mod;
  });
};
