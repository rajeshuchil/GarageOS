import { defineConfig } from 'tsup';

export default defineConfig({
  entry: ['src/server.ts'],
  format: 'esm',
  target: 'node24',
  sourcemap: true,
  clean: true,
  // Our own packages are TypeScript source, so they are bundled in.
  // Everything from npm stays outside and is loaded from node_modules.
  noExternal: [/^@garageos\//],
});
