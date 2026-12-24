const { defineConfig, globalIgnores } = require('eslint/config');
const expo = require('eslint-config-expo/flat');

module.exports = defineConfig([
  globalIgnores(['android/', 'ios/', 'dist/', 'docs/', '.expo/']),
  expo,
  {
    files: ['src/engine/**/*.{ts,tsx}', 'src/strokes/**/*.{ts,tsx}'],
    rules: {
      'no-restricted-imports': [
        'error',
        {
          patterns: [
            {
              regex: '^(react|expo|@react-native|@expo|@shopify)([-/]|$)',
              message:
                'src/engine and src/strokes are plain TypeScript: no React, React Native or Skia.',
            },
          ],
        },
      ],
    },
  },
]);
