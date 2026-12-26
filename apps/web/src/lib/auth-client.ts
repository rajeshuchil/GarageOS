import { createAuthClient } from 'better-auth/react';

/** Talks to Better Auth on the Express API, through the website's /api address. */
export const authClient = createAuthClient();

/** Plain sentences for the refusals people actually meet. */
export function authMessage(error: { code?: string; message?: string; status?: number }) {
  if (error.status === 429) return 'Too many attempts. Wait a minute and try again.';
  if (error.code === 'INVALID_EMAIL_OR_PASSWORD') return 'The email or password is not correct.';
  if (error.code?.startsWith('USER_ALREADY_EXISTS')) {
    return 'An account with this email already exists. Sign in instead.';
  }
  if (error.code === 'INVALID_TOKEN') return 'This link has expired or was already used.';
  if (error.code === 'INVALID_PASSWORD') return 'The current password is not correct.';
  if (!error.status || error.status >= 500) {
    return 'GarageOS could not be reached. Please try again.';
  }
  return error.message ?? 'Something went wrong. Please try again.';
}

/** Ends the session on the server, then loads a fresh page so nothing private stays in memory. */
export async function signOut() {
  await authClient.signOut();
  window.location.replace('/login');
}
