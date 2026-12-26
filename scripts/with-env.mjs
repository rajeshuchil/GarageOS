// Loads the root .env file, then runs a command with those variables available.
// Usage: node scripts/with-env.mjs "next dev --port ${WEB_PORT:-3000}"
// This gives every app one shared .env file. Variables that are already set
// (for example in CI) win over the values in the file.
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

// Secrets kept outside the project (see scripts/setup-secrets.mjs). Loaded first, so it wins
// over .env.
const secretsFile = join(homedir(), '.config', 'garageos', 'secrets.env');
if (existsSync(secretsFile)) process.loadEnvFile(secretsFile);

const envFile = fileURLToPath(new URL('../.env', import.meta.url));
if (existsSync(envFile)) {
  process.loadEnvFile(envFile);
} else if (!process.env.CI) {
  console.warn('No .env file found. Create one with: cp .env.example .env');
}

const command = process.argv.slice(2).join(' ');
if (!command) {
  console.error('Usage: node scripts/with-env.mjs "<command>"');
  process.exit(2);
}

// "exec" replaces the shell with the command, so stop signals reach it directly.
const child = spawn('sh', ['-c', `exec ${command}`], { stdio: 'inherit' });

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => child.kill(signal));
}
child.on('exit', (code, signal) => process.exit(code ?? (signal ? 1 : 0)));
