import { cookies } from 'next/headers';
import { getClerk, type Clerk } from './store';
import { readToken, sameText, signToken } from './secure';

const ADMIN_COOKIE = 'vb_admin';
const CLERK_COOKIE = 'vb_clerk';
const OWNER_COOKIE = 'vb_owner';
const ADMIN_HOURS = 8;
const CLERK_HOURS = 12;

export function adminPasswordSet(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD);
}

export function adminPasswordMatches(input: string): boolean {
  const expected = process.env.ADMIN_PASSWORD;
  return Boolean(expected) && sameText(input, expected!);
}

const cookieOptions = (hours: number) => ({
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
  maxAge: hours * 3600,
});

export async function signInAdmin(): Promise<void> {
  const jar = await cookies();
  jar.set(ADMIN_COOKIE, signToken({ role: 'admin', id: 'admin', exp: Date.now() + ADMIN_HOURS * 3600_000 }), cookieOptions(ADMIN_HOURS));
}

export async function signInClerkCookie(clerkId: string): Promise<void> {
  const jar = await cookies();
  jar.set(CLERK_COOKIE, signToken({ role: 'clerk', id: clerkId, exp: Date.now() + CLERK_HOURS * 3600_000 }), cookieOptions(CLERK_HOURS));
}

export async function signOut(role: 'admin' | 'clerk'): Promise<void> {
  const jar = await cookies();
  jar.delete(role === 'admin' ? ADMIN_COOKIE : CLERK_COOKIE);
}

export async function isAdmin(): Promise<boolean> {
  const jar = await cookies();
  return readToken(jar.get(ADMIN_COOKIE)?.value)?.role === 'admin';
}

/** The signed-in clerk, or null. A clerk who was disabled is signed out at once. */
export async function currentClerk(): Promise<Clerk | null> {
  const jar = await cookies();
  const token = readToken(jar.get(CLERK_COOKIE)?.value);
  if (token?.role !== 'clerk') return null;
  const clerk = await getClerk(token.id);
  return clerk?.active ? clerk : null;
}

// ---------- The owner, who runs this copy and reads its usage ----------

export function ownerPasswordMatches(input: string): boolean {
  const expected = process.env.OWNER_PASSWORD;
  return Boolean(expected) && sameText(input, expected!);
}

export async function signInOwner(): Promise<void> {
  const jar = await cookies();
  jar.set(OWNER_COOKIE, signToken({ role: 'owner', id: 'owner', exp: Date.now() + ADMIN_HOURS * 3600_000 }), cookieOptions(ADMIN_HOURS));
}

export async function signOutOwner(): Promise<void> {
  const jar = await cookies();
  jar.delete(OWNER_COOKIE);
}

export async function isOwner(): Promise<boolean> {
  const jar = await cookies();
  return readToken(jar.get(OWNER_COOKIE)?.value)?.role === 'owner';
}
