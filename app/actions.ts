'use server';

import { revalidatePath } from 'next/cache';
import { redirect } from 'next/navigation';
import {
  adminPasswordMatches,
  isAdmin,
  ownerPasswordMatches,
  signInAdmin,
  signInClerkCookie,
  signInOwner,
  signOut,
  signOutOwner,
} from '@/lib/server/auth';
import { ADMIN, addClerk, addCourt, audit, resetClerkPassword, setClerkActive, signInClerk, usernameOk } from '@/lib/server/store';

export interface FormState {
  error?: string;
  ok?: string;
}

const text = (form: FormData, key: string) => String(form.get(key) ?? '').trim();

// ---------- Clerks ----------

export async function clerkSignIn(_state: FormState, form: FormData): Promise<FormState> {
  const clerk = await signInClerk(text(form, 'username'), String(form.get('password') ?? ''));
  if (!clerk) return { error: 'That username and password do not match an active clerk.' };
  await signInClerkCookie(clerk.id);
  await audit({ type: 'clerk', id: clerk.id, name: clerk.name }, 'clerk.signed_in', clerk.id);
  redirect('/record');
}

export async function clerkSignOut(): Promise<void> {
  await signOut('clerk');
  redirect('/signin');
}

// ---------- Registrar ----------

export async function adminSignIn(_state: FormState, form: FormData): Promise<FormState> {
  if (!process.env.ADMIN_PASSWORD) return { error: 'Set ADMIN_PASSWORD on the server to turn the court admin on.' };
  if (!adminPasswordMatches(String(form.get('password') ?? ''))) {
    await audit({ type: 'system', name: 'Sign-in' }, 'admin.sign_in_failed');
    return { error: 'That password is not right.' };
  }
  await signInAdmin();
  await audit(ADMIN, 'admin.signed_in');
  redirect('/admin');
}

export async function adminSignOut(): Promise<void> {
  await signOut('admin');
  redirect('/admin/login');
}

async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect('/admin/login');
}

export async function createCourt(_state: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const name = text(form, 'name');
  if (name.length < 3) return { error: 'Give the court or room a name.' };
  await addCourt(ADMIN, name, text(form, 'location'));
  revalidatePath('/admin', 'layout');
  return { ok: `${name} added.` };
}

export async function createClerk(_state: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const name = text(form, 'name');
  const username = text(form, 'username').toLowerCase();
  const courtId = text(form, 'court');
  const password = String(form.get('password') ?? '');
  if (name.length < 2) return { error: 'Give the clerk a name.' };
  if (!usernameOk(username)) return { error: 'Usernames are 3 to 32 lowercase letters, numbers, dots, dashes or underscores.' };
  if (!courtId) return { error: 'Pick the court this clerk records for. Add a court first if there is none.' };
  if (password.length < 10) return { error: 'Passwords need at least 10 characters.' };
  try {
    await addClerk(ADMIN, { name, username, courtId, password });
  } catch {
    return { error: 'That username is taken.' };
  }
  revalidatePath('/admin', 'layout');
  return { ok: `${name} can now sign in as ${username}.` };
}

export async function toggleClerk(form: FormData): Promise<void> {
  await requireAdmin();
  await setClerkActive(ADMIN, text(form, 'id'), form.get('active') === 'true');
  redirect('/admin/clerks');
}

export async function resetPassword(_state: FormState, form: FormData): Promise<FormState> {
  await requireAdmin();
  const password = String(form.get('password') ?? '');
  if (password.length < 10) return { error: 'At least 10 characters.' };
  await resetClerkPassword(ADMIN, text(form, 'id'), password);
  return { ok: 'Password changed.' };
}

export interface VerifyState extends FormState {
  intact?: boolean;
  actual?: string;
  claimed?: string | null;
  record?: { id: string; title: string; case_number: string; court_name: string | null; status: string } | null;
}

export async function verifyRecord(_state: VerifyState, form: FormData): Promise<VerifyState> {
  await requireAdmin();
  const { verify } = await import('@/lib/server/store');
  const pasted = String(form.get('text') ?? '');
  const file = form.get('file');
  const body = file instanceof File && file.size > 0 ? await file.text() : pasted;
  if (!body.trim()) return { error: 'Paste a downloaded record or choose its file.' };
  if (body.length > 5_000_000) return { error: 'That file is too large to be a Verbatim record.' };
  const result = await verify(body);
  await audit(ADMIN, 'record.verified', result.record?.id ?? '', result.intact ? 'intact' : 'changed');
  const r = result.record;
  return {
    intact: result.intact,
    actual: result.actual,
    claimed: result.claimed,
    record: r ? { id: r.id, title: r.title, case_number: r.case_number, court_name: r.court_name, status: r.status } : null,
  };
}

// ---------- Owner ----------

export async function ownerSignIn(_state: FormState, form: FormData): Promise<FormState> {
  if (!process.env.OWNER_PASSWORD) return { error: 'Set OWNER_PASSWORD on the server to turn usage on.' };
  if (!ownerPasswordMatches(String(form.get('password') ?? ''))) return { error: 'That password is not right.' };
  await signInOwner();
  redirect('/owner');
}

export async function ownerSignOut(): Promise<void> {
  await signOutOwner();
  redirect('/owner/login');
}
