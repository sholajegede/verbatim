import { currentClerk } from './auth';
import { config } from './config';
import { fail } from './http';

/** With REQUIRE_SIGN_IN on, the speech routes only serve signed-in clerks. */
export async function gate(): Promise<Response | null> {
  if (!config.requireSignIn()) return null;
  return (await currentClerk()) ? null : fail(401, 'Sign in as a clerk to record.');
}
