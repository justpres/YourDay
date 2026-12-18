/**
 * Dynamic Expo config layered over app.json.
 * - Production Play Store AAB builds bundle 64-bit ARM (arm64-v8a), 32-bit ARM (armeabi-v7a),
 *   and x86_64 (Chromebooks / x86 tablets); Google Play delivers per-ABI split APKs so ARM
 *   devices download zero extra bytes.
 * - Preview / development APK builds keep arm64-v8a only for fast side-loading and installs.
 */
module.exports = ({ config }) => {
  const buildProfile =
    process.env.EAS_BUILD_PROFILE || process.env.YOURDAY_BUILD_PROFILE || 'development';
  const isProduction = buildProfile === 'production';

  const plugins = Array.isArray(config.plugins)
    ? config.plugins.map((plugin) => {
        if (Array.isArray(plugin) && plugin[0] === 'expo-build-properties') {
          const pluginOptions = plugin[1] || {};
          const androidOptions = pluginOptions.android || {};
          return [
            'expo-build-properties',
            {
              ...pluginOptions,
              android: {
                ...androidOptions,
                buildArchs: isProduction
                  ? ['arm64-v8a', 'armeabi-v7a', 'x86_64']
                  : ['arm64-v8a'],
              },
            },
          ];
        }
        return plugin;
      })
    : config.plugins;

  return {
    ...config,
    plugins,
  };
};
