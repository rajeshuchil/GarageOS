// Creates this computer's private settings file with a random session-signing secret.
// It lives in your home folder, not the project: the project is on an NTFS drive, where file
// permissions cannot be restricted. The secret is never printed.
import { randomBytes } from 'node:crypto';
import { appendFileSync, chmodSync, existsSync, mkdirSync, readFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join } from 'node:path';

const file = join(homedir(), '.config', 'garageos', 'secrets.env');
const current = existsSync(file) ? readFileSync(file, 'utf8') : '';

if (/^BETTER_AUTH_SECRET=.{32,}$/m.test(current)) {
  console.log(`Already set up: ${file}`);
} else {
  mkdirSync(dirname(file), { recursive: true, mode: 0o700 });
  appendFileSync(file, `BETTER_AUTH_SECRET=${randomBytes(32).toString('base64url')}\n`, {
    mode: 0o600,
  });
  chmodSync(file, 0o600);
  console.log(`Created a new secret in ${file}`);
}
