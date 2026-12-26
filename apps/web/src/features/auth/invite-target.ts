/**
 * Where to go after signing in. Only an invitation ID is accepted from the address bar, so a
 * crafted link cannot send anyone to another website.
 */
export function inviteTarget(invite: string | undefined) {
  return invite && /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(invite)
    ? { invite, next: `/invite/${invite}`, query: `?invite=${invite}` }
    : { invite: null, next: '/dashboard', query: '' };
}
