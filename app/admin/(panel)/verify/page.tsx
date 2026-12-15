import type { Metadata } from 'next';
import { verifyRecord } from '@/app/actions';
import { VerifyForm } from '@/components/forms';

export const metadata: Metadata = { title: 'Verbatim · Check a record' };

export default function Verify() {
  return (
    <>
      <h1 className="display">Check a record</h1>
      <p className="admin-lead">
        When a downloaded record comes back to the court, on appeal or from a lawyer, check it here. Verbatim recomputes its fingerprint and
        tells you if a word changed and which saved record it came from.
      </p>
      <VerifyForm action={verifyRecord} />
    </>
  );
}
