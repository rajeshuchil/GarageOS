// Read by the server layout and written by the browser, so this file must not be 'use client':
// a server component importing a value from a client file gets a placeholder, not the value.

export const DEMO_MODE_COOKIE = 'garageos-demo';
export const SIDEBAR_COOKIE = 'garageos-sidebar';

export function saveCookie(name: string, value: string) {
  document.cookie = `${name}=${value}; path=/; max-age=31536000; samesite=lax`;
}
export const JOB_VIEW_COOKIE = 'garageos-jobs-view';
