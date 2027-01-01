import fs from 'node:fs';
import path from 'node:path';
import { defineConfig, type Plugin } from 'vitest/config';

const preferTypeScriptOverLegacyJs: Plugin = {
  name: 'prefer-ts-over-legacy-js',
  enforce: 'pre',
  resolveId(source, importer) {
    if (!importer || !source.endsWith('.js') || !source.startsWith('.')) {
      return null;
    }

    const importerDir = path.dirname(importer);
    const tsCandidate = path.resolve(importerDir, source.slice(0, -3) + '.ts');

    if (fs.existsSync(tsCandidate)) {
      return tsCandidate;
    }

    return null;
  },
};

export default defineConfig({
  plugins: [preferTypeScriptOverLegacyJs],
  test: {
    environment: 'node',
    include: ['tests/**/*.test.ts'],
  },
});
