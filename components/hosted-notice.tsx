import { config } from '@/lib/server/config';

/** On the public demo the database is temporary, so say so wherever records are saved. */
export function HostedNotice() {
  if (!config.hosted()) return null;
  return (
    <div className="notice-bar">
      This is the public demo. Saved records are wiped when the server restarts. A court runs its own copy on its own server.
    </div>
  );
}
