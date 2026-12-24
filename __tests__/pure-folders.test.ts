import { spawnSync } from 'node:child_process';

// Runs the real ESLint config, so the test fails if the import rule is removed or loosened.
function restrictedImports(file: string, modules: string[]): number {
  const code = modules.map((name) => `import '${name}';`).join('\n');
  const { stdout } = spawnSync(
    process.execPath,
    ['node_modules/eslint/bin/eslint.js', '--stdin', '--stdin-filename', file, '--format', 'json'],
    { input: code, encoding: 'utf8' },
  );
  const [result] = JSON.parse(stdout) as { messages: { ruleId: string }[] }[];
  return result.messages.filter((m) => m.ruleId === 'no-restricted-imports').length;
}

const uiModules = [
  'react',
  'react/jsx-runtime',
  'react-native',
  'react-native-reanimated',
  '@shopify/react-native-skia',
];

test.each(['src/engine/example.ts', 'src/strokes/example.ts'])(
  '%s cannot import React, React Native or Skia',
  (file) => {
    expect(restrictedImports(file, uiModules)).toBe(uiModules.length);
    expect(restrictedImports(file, ['../types'])).toBe(0);
  },
  30_000,
);

test('other folders can import them', () => {
  expect(restrictedImports('src/timo/example.tsx', uiModules)).toBe(0);
}, 30_000);
