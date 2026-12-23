import api from '../api';

export type Session = { role: string | null };

// The roles that belong to customers of this app rather than to
// the people running it. Derived from the brief's own
// stakeholders; empty when the app serves one audience.
export const CUSTOMER_ROLES: string[] = ["patients"];

// The stakeholder list says "clients" and a token says
// "client", so both sides lose a trailing s before they meet.
const norm = (r: unknown): string =>
  String(r ?? '').trim().toLowerCase()
    .replace(/[\s-]+/g, '_').replace(/s$/, '');

/** Staff unless a customer or an unknown role (the API's sees_all). */
export function isStaff(role: string | null | undefined): boolean {
  if (!CUSTOMER_ROLES.length) return true;
  const r = norm(role);
  // Normalised on both sides, as the API does: norm('anonymous') is
  // 'anonymou', so the raw list never matched it and it passed as staff.
  if (['', 'user', 'guest', 'none', 'null', 'anonymous'].map(norm).includes(r)) return false;
  return !CUSTOMER_ROLES.map(norm).includes(r);
}

// Staff tiers, from the role names the brief uses. Empty when it
// names none, and then every staff member is treated alike.
export const ADMIN_ROLES: string[] = ["admin"];
export const READ_ONLY_ROLES: string[] = [];
// The staff roles by the one id every server guard uses (layer_kit.role_lists).
export const STAFF_ROLES: string[] = ["doctor"];

// Roles the idea asks two-step sign-in of (its MFA / 2FA sentence).
// The API requires it of them unless an admin changes the role's
// setting in Settings (scaffold_injector _MFA_DEFAULT_REQUIRED).
export const MFA_REQUIRED_ROLES: string[] = [];

// Records customers may read but only staff write, because the idea
// gives the customer only reading verbs for them ("track referrals")
// and the staff the writing ("refer patients"). The API reads this list
// and refuses a customer's create, change or delete (scaffold_injector).
export const CUSTOMER_READ_ONLY: string[] = [];

/** May open the screens that run the platform. Unknown role: no. */
export function isAdmin(role: string | null | undefined): boolean {
  const r = norm(role);
  if (!r) return false;
  if (!ADMIN_ROLES.length) return isStaff(role);
  return ADMIN_ROLES.map(norm).includes(r);
}

/** May add, change or delete. False for a known read-only role and for
 *  an unknown (empty) role: fails closed, as isStaff and isAdmin do.
 *  The backend refuses the write as well; this only stops offering it. */
export function canWrite(role: string | null | undefined): boolean {
  const r = norm(role);
  if (!r) return false;
  return !READ_ONLY_ROLES.map(norm).includes(r);
}

let pending: Promise<Session> | null = null;

/** The signed-in user, fetched once per page load. */
export function loadSession(): Promise<Session> {
  if (!pending) {
    pending = api.get('/api/auth/me')
      .then(r => {
        const d: any = r?.data ?? {};
        const u = d.user ?? d;
        return { role: u?.role ?? u?.user_type ?? u?.type ?? null };
      })
      // An endpoint that does not answer leaves the role unknown,
      // which fails closed: no staff or admin screens.
      .catch(() => ({ role: null } as Session));
  }
  return pending;
}
