import { useCallback, useEffect, useState } from 'react';
import { toast } from 'react-toastify';
import { MailWarning, MailCheck } from 'lucide-react';
import api, { errorMessage } from '../../lib/api';
import { formatDateTime } from '../../lib/format';
import Card from '../ui/Card';
import Button from '../ui/Button';

/** Outbox health: queued / sent today / failed, with Retry for failed emails. */
export default function EmailDeliveryPanel() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [retrying, setRetrying] = useState(null);

  const load = useCallback(async () => {
    try {
      const res = await api.get('/admin/emails');
      setData(res.data.data);
      setError(null);
    } catch (err) {
      setError(errorMessage(err));
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  const retry = async (id) => {
    setRetrying(id);
    try {
      await api.post(`/admin/emails/${id}/retry`);
      toast.success('Email queued for another attempt');
      await load();
    } catch (err) {
      toast.error(errorMessage(err));
    } finally {
      setRetrying(null);
    }
  };

  return (
    <Card aria-labelledby="email-delivery-heading">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="email-delivery-heading" className="text-lg">Email delivery</h2>
          <p className="text-sm text-gray-600">Order and account emails are queued and retried automatically.</p>
        </div>
        {data && (
          <dl className="flex gap-5 text-sm">
            <div><dt className="text-gray-600">Queued</dt><dd className="font-semibold tabular-nums">{data.pending}</dd></div>
            <div><dt className="text-gray-600">Sent (24h)</dt><dd className="font-semibold tabular-nums">{data.sentLastDay}</dd></div>
            <div><dt className="text-gray-600">Failed</dt><dd className={`font-semibold tabular-nums ${data.failed ? 'text-red-700' : ''}`}>{data.failed}</dd></div>
          </dl>
        )}
      </div>

      {error && <p className="mt-4 text-sm text-red-700">{error} <button type="button" className="link tap" onClick={load}>Try again</button></p>}

      {data && data.failedEmails.length === 0 && (
        <p className="mt-4 flex items-center gap-2 text-sm text-leaf-700"><MailCheck className="h-4 w-4" aria-hidden="true" /> No failed emails.</p>
      )}

      {data && data.failedEmails.length > 0 && (
        <ul className="mt-4 divide-y divide-gray-200 border-t border-gray-200">
          {data.failedEmails.map((email) => (
            <li key={email.id} className="flex flex-wrap items-center gap-3 py-3 text-sm">
              <MailWarning className="h-5 w-5 shrink-0 text-red-700" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <p className="font-medium text-ink">{email.subject}</p>
                <p className="truncate text-gray-600">To {email.to} · {email.attempts} attempts · queued {formatDateTime(email.createdAt)}</p>
                {email.lastError && <p className="truncate text-xs text-red-800" title={email.lastError}>{email.lastError}</p>}
              </div>
              <Button size="sm" variant="secondary" loading={retrying === email.id} onClick={() => retry(email.id)}>Retry</Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
