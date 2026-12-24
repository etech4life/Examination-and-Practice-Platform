import { useCallback, useEffect, useState, type ChangeEvent } from 'react';
import { Award, BadgeCheck, PenLine, RotateCcw, Search, ShieldAlert, ShieldCheck, Upload, X } from 'lucide-react';
import {
  staffService,
  staffErrorMessage,
  type CertificateSettings,
  type IssuedCertificate,
} from '@/services/staffService';
import { verificationUrl } from '@/utils/verifyUrl';
import { Badge, Card, EmptyState, Field, Modal, Notice, Spinner, StatTile, dangerButton, inputClass, primaryButton, secondaryButton } from '../ui';

const fmt = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';

const EMPTY: CertificateSettings = { signatoryName: '', signatoryTitle: '', signatureImage: '' };

export default function CertificatesPanel() {
  const [rows, setRows] = useState<IssuedCertificate[]>([]);
  const [totals, setTotals] = useState({ issued: 0, revoked: 0 });
  const [canEdit, setCanEdit] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [q, setQ] = useState('');
  const [status, setStatus] = useState<'' | 'issued' | 'revoked'>('');
  const [notice, setNotice] = useState<{ tone: 'success' | 'error'; text: string } | null>(null);

  const [settings, setSettings] = useState<CertificateSettings>(EMPTY);
  const [savingSettings, setSavingSettings] = useState(false);

  const [target, setTarget] = useState<{ row: IssuedCertificate; action: 'revoke' | 'reinstate' } | null>(null);
  const [reason, setReason] = useState('');
  const [acting, setActing] = useState(false);

  const load = useCallback(async (query: string, which: '' | 'issued' | 'revoked') => {
    setLoading(true);
    setError(null);
    try {
      const data = await staffService.getCertificates({ q: query, status: which });
      setRows(data.credentials);
      setTotals(data.totals);
      setCanEdit(data.canEdit);
    } catch (err) {
      setError(staffErrorMessage(err, 'Certificates could not be loaded.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const t = window.setTimeout(() => void load(q.trim(), status), q ? 300 : 0);
    return () => window.clearTimeout(t);
  }, [load, q, status]);

  useEffect(() => {
    staffService
      .getCertificateSettings()
      .then((data) => setSettings({ ...EMPTY, ...data.settings }))
      .catch(() => undefined);
  }, []);

  const pickSignature = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    if (!/^image\/(png|jpeg|webp)$/.test(file.type) || file.size > 200 * 1024) {
      setNotice({ tone: 'error', text: 'Use a PNG, JPG or WebP signature image of 200 KB or less.' });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => setSettings((s) => ({ ...s, signatureImage: String(reader.result || '') }));
    reader.readAsDataURL(file);
  };

  const saveSettings = async () => {
    setSavingSettings(true);
    setNotice(null);
    try {
      const res = await staffService.saveCertificateSettings({
        signatoryName: settings.signatoryName.trim(),
        signatoryTitle: settings.signatoryTitle.trim(),
        signatureImage: settings.signatureImage,
      });
      setSettings({ ...EMPTY, ...res.settings });
      setNotice({ tone: 'success', text: res.message });
    } catch (err) {
      setNotice({ tone: 'error', text: staffErrorMessage(err, 'The signatory could not be saved.') });
    } finally {
      setSavingSettings(false);
    }
  };

  const confirm = async () => {
    if (!target) return;
    setActing(true);
    try {
      const res = await staffService.setCertificateStatus(target.row.code, target.action, reason.trim());
      setNotice({ tone: 'success', text: res.message });
      setTarget(null);
      setReason('');
      await load(q.trim(), status);
    } catch (err) {
      setNotice({ tone: 'error', text: staffErrorMessage(err, 'The certificate could not be updated.') });
    } finally {
      setActing(false);
    }
  };

  const signatoryPartial = Boolean(settings.signatoryName.trim()) !== Boolean(settings.signatoryTitle.trim());

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatTile icon={Award} label="Issued" value={totals.issued + totals.revoked} />
        <StatTile icon={ShieldCheck} label="Valid" value={totals.issued} tone="text-emerald-600" />
        <StatTile icon={ShieldAlert} label="Revoked" value={totals.revoked} tone="text-red-600" />
      </div>

      {notice && (
        <Notice tone={notice.tone} onDismiss={() => setNotice(null)}>
          {notice.text}
        </Notice>
      )}

      <Card
        title="Signatory"
        subtitle="Printed on certificates issued from now on. Already-issued certificates keep the signatory they were issued with."
        icon={PenLine}
      >
        <div className="grid grid-cols-1 lg:grid-cols-[1fr_1fr_auto] gap-4 items-start">
          <Field label="Full name" htmlFor="sig-name" error={signatoryPartial && !settings.signatoryName.trim() ? 'Required with a title' : undefined}>
            <input
              id="sig-name"
              className={inputClass}
              value={settings.signatoryName}
              disabled={!canEdit}
              maxLength={80}
              placeholder="e.g. the Registrar's full name"
              onChange={(e) => setSettings((s) => ({ ...s, signatoryName: e.target.value }))}
            />
          </Field>
          <Field label="Title" htmlFor="sig-title" error={signatoryPartial && !settings.signatoryTitle.trim() ? 'Required with a name' : undefined}>
            <input
              id="sig-title"
              className={inputClass}
              value={settings.signatoryTitle}
              disabled={!canEdit}
              maxLength={80}
              placeholder="e.g. Academic Registrar"
              onChange={(e) => setSettings((s) => ({ ...s, signatoryTitle: e.target.value }))}
            />
          </Field>
          <Field label="Signature image (optional)">
            <div className="flex items-center gap-2">
              <div className="h-[42px] w-40 border border-slate-200 rounded-lg bg-white flex items-center justify-center overflow-hidden">
                {settings.signatureImage ? (
                  <img src={settings.signatureImage} alt="Signature" className="max-h-9 max-w-full object-contain" />
                ) : (
                  <span className="text-[11px] text-slate-400">None</span>
                )}
              </div>
              {canEdit && (
                <>
                  <label className={`${secondaryButton} cursor-pointer`}>
                    <Upload className="w-4 h-4" /> Upload
                    <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={pickSignature} />
                  </label>
                  {settings.signatureImage && (
                    <button type="button" className={secondaryButton} onClick={() => setSettings((s) => ({ ...s, signatureImage: '' }))} aria-label="Remove signature image">
                      <X className="w-4 h-4" />
                    </button>
                  )}
                </>
              )}
            </div>
          </Field>
        </div>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            Only enter a person who is authorised to sign for the school. Without one, certificates say "Examinations Office" and no signature is shown.
          </p>
          {canEdit ? (
            <button type="button" className={primaryButton} onClick={() => void saveSettings()} disabled={savingSettings || signatoryPartial}>
              {savingSettings ? 'Saving…' : 'Save signatory'}
            </button>
          ) : (
            <Badge tone="slate">Only school admins can change this</Badge>
          )}
        </div>
      </Card>

      <Card
        title="Issued certificates"
        icon={BadgeCheck}
        bodyClassName="p-0"
        actions={
          <div className="flex flex-wrap gap-2">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                className={`${inputClass} pl-9 w-56`}
                placeholder="Name, number or code"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="Search certificates"
              />
            </div>
            <select className={`${inputClass} w-32`} value={status} onChange={(e) => setStatus(e.target.value as typeof status)} aria-label="Filter by status">
              <option value="">All</option>
              <option value="issued">Valid</option>
              <option value="revoked">Revoked</option>
            </select>
          </div>
        }
      >
        {error ? (
          <div className="p-5">
            <Notice tone="error" onRetry={() => void load(q.trim(), status)}>
              {error}
            </Notice>
          </div>
        ) : loading ? (
          <div className="p-8">
            <Spinner label="Loading certificates…" />
          </div>
        ) : rows.length === 0 ? (
          <EmptyState icon={Award} title={q || status ? 'No certificates match' : 'No certificates issued yet'} />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm min-w-[820px]">
              <thead>
                <tr className="text-left text-[11px] font-bold uppercase tracking-wider text-slate-500 border-b border-slate-100">
                  <th className="px-5 py-2.5">Holder</th>
                  <th className="px-3 py-2.5">Year</th>
                  <th className="px-3 py-2.5">Issued</th>
                  <th className="px-3 py-2.5">Status</th>
                  <th className="px-3 py-2.5">Verification ID</th>
                  <th className="px-5 py-2.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {rows.map((row) => (
                  <tr key={row.code} className="hover:bg-slate-50 align-top">
                    <td className="px-5 py-3">
                      <p className="font-bold text-ur-primary-dark">{row.holder}</p>
                      <p className="text-[11px] text-slate-500 tabular-nums">
                        {row.registrationNumber}
                        {row.program ? ` · ${row.program}` : ''}
                      </p>
                    </td>
                    <td className="px-3 py-3 tabular-nums">{row.academicYear}</td>
                    <td className="px-3 py-3 tabular-nums whitespace-nowrap">{fmt(row.issuedAt)}</td>
                    <td className="px-3 py-3">
                      {row.status === 'revoked' ? (
                        <div className="space-y-1">
                          <Badge tone="red">Revoked</Badge>
                          <p className="text-[11px] text-slate-500 max-w-[220px]">
                            {fmt(row.revokedAt)}
                            {row.revokedBy ? ` by ${row.revokedBy}` : ''}: {row.revokedReason}
                          </p>
                        </div>
                      ) : (
                        <Badge tone="green">Valid</Badge>
                      )}
                    </td>
                    <td className="px-3 py-3 font-mono text-[11px] text-slate-600 break-all">{row.code}</td>
                    <td className="px-5 py-3">
                      <div className="flex justify-end gap-2">
                        <a href={verificationUrl(row.code)} target="_blank" rel="noopener" className={secondaryButton}>
                          <ShieldCheck className="w-4 h-4" /> Verify
                        </a>
                        {canEdit &&
                          (row.status === 'issued' ? (
                            <button type="button" className={dangerButton} onClick={() => setTarget({ row, action: 'revoke' })}>
                              <ShieldAlert className="w-4 h-4" /> Revoke
                            </button>
                          ) : (
                            <button type="button" className={secondaryButton} onClick={() => setTarget({ row, action: 'reinstate' })}>
                              <RotateCcw className="w-4 h-4" /> Reinstate
                            </button>
                          ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Modal
        open={Boolean(target)}
        title={target?.action === 'revoke' ? 'Revoke certificate' : 'Reinstate certificate'}
        onClose={() => {
          setTarget(null);
          setReason('');
        }}
        size="sm"
        footer={
          <>
            <button type="button" className={secondaryButton} onClick={() => setTarget(null)} disabled={acting}>
              Cancel
            </button>
            <button
              type="button"
              className={target?.action === 'revoke' ? dangerButton : primaryButton}
              onClick={() => void confirm()}
              disabled={acting || (target?.action === 'revoke' && reason.trim().length < 5)}
            >
              {acting ? 'Saving…' : target?.action === 'revoke' ? 'Revoke' : 'Reinstate'}
            </button>
          </>
        }
      >
        {target && (
          <div className="space-y-4 text-sm">
            <p>
              <strong>{target.row.holder}</strong> · <span className="font-mono text-xs">{target.row.code}</span>
            </p>
            {target.action === 'revoke' ? (
              <>
                <p className="text-slate-600">
                  The public verification page will show this certificate as revoked, with the date and your reason.
                </p>
                <Field label="Reason" htmlFor="revoke-reason" hint="Shown on the verification page.">
                  <textarea
                    id="revoke-reason"
                    className={inputClass}
                    rows={3}
                    maxLength={300}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="e.g. Issued in error after a results correction"
                  />
                </Field>
              </>
            ) : (
              <p className="text-slate-600">The certificate becomes valid again on the verification page.</p>
            )}
          </div>
        )}
      </Modal>
    </div>
  );
}
