import { useRef, useState } from 'react';
import { ImagePlus, Trash2 } from 'lucide-react';
import { Field, inputClass, secondaryButton } from '@/components/staff/ui';
import { SchoolLogo } from '@/components/brand/Brand';
import { DEFAULT_LABELS_BY_TYPE, logoFromFile } from '@/services/platformAdminService';
import type { InstitutionLabels } from '@/services/platformService';
import { parseLevels, type DraftErrors, type SchoolDraft } from './schoolDraft';

// Editable school fields shared by "Register a school" and "Manage school".

type Props = {
  draft: SchoolDraft;
  onChange: (next: SchoolDraft) => void;
  errors: DraftErrors;
  disabled?: boolean;
  /** Show only one group of fields. */
  section?: 'details' | 'wording' | 'all';
};

export function SchoolDetailsFields({ draft, onChange, errors, disabled, section = 'all' }: Props) {
  const set = <K extends keyof SchoolDraft>(key: K, value: SchoolDraft[K]) => onChange({ ...draft, [key]: value });
  const setLabel = (key: keyof InstitutionLabels, value: string) => onChange({ ...draft, labels: { ...draft.labels, [key]: value } });

  const switchType = (type: 'university' | 'secondary') => {
    // Changing type proposes that type's usual wording and levels.
    onChange({
      ...draft,
      type,
      labels: { ...DEFAULT_LABELS_BY_TYPE[type] },
      levels: type === 'secondary' ? '1, 2, 3, 4, 5, 6' : '1, 2, 3, 4',
    });
  };

  return (
    <div className="space-y-4">
      {section !== 'wording' && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Full name" htmlFor="school-name" error={errors.name}>
              <input id="school-name" className={inputClass} value={draft.name} disabled={disabled} onChange={(e) => set('name', e.target.value)} placeholder="e.g. Kigali Independent University" />
            </Field>
            <Field label="Short name" htmlFor="school-short" error={errors.shortName} hint="Shown on certificates and headers.">
              <input id="school-short" className={inputClass} value={draft.shortName} maxLength={30} disabled={disabled} onChange={(e) => set('shortName', e.target.value)} placeholder="e.g. ULK" />
            </Field>
          </div>

          <fieldset className="space-y-1.5">
            <legend className="text-xs font-bold text-slate-700">Type of school</legend>
            <div className="grid grid-cols-2 gap-2">
              {(['university', 'secondary'] as const).map((type) => (
                <label
                  key={type}
                  className={`flex items-center gap-2 rounded-md border px-3 py-2 text-xs font-semibold cursor-pointer ${
                    draft.type === type ? 'border-ur-primary bg-ur-primary-soft text-ur-navy' : 'border-slate-300 text-slate-700 hover:bg-slate-50'
                  }`}
                >
                  <input type="radio" name="school-type" checked={draft.type === type} disabled={disabled} onChange={() => switchType(type)} className="accent-ur-primary" />
                  {type === 'university' ? 'University or college' : 'Secondary school'}
                </label>
              ))}
            </div>
          </fieldset>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <Field label="City" htmlFor="school-city">
              <input id="school-city" className={inputClass} value={draft.city} disabled={disabled} onChange={(e) => set('city', e.target.value)} placeholder="e.g. Kigali" />
            </Field>
            <Field label="Country" htmlFor="school-country">
              <input id="school-country" className={inputClass} value={draft.country} disabled={disabled} onChange={(e) => set('country', e.target.value)} />
            </Field>
            <Field label="Brand colour" htmlFor="school-colour" error={errors.primaryColor}>
              <div className="flex gap-2">
                <input type="color" aria-label="Pick brand colour" value={/^#[0-9A-Fa-f]{6}$/.test(draft.primaryColor) ? draft.primaryColor : '#00618B'} disabled={disabled} onChange={(e) => set('primaryColor', e.target.value.toUpperCase())} className="h-9 w-10 rounded border border-slate-300 bg-white p-0.5 cursor-pointer" />
                <input id="school-colour" className={`${inputClass} font-mono`} value={draft.primaryColor} disabled={disabled} onChange={(e) => set('primaryColor', e.target.value)} />
              </div>
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Website (optional)" htmlFor="school-web" error={errors.website}>
              <input id="school-web" className={inputClass} value={draft.website} disabled={disabled} onChange={(e) => set('website', e.target.value)} placeholder="https://" />
            </Field>
            <Field label="Contact email (optional)" htmlFor="school-mail" error={errors.contactEmail} hint="Not shown publicly.">
              <input id="school-mail" type="email" className={inputClass} value={draft.contactEmail} disabled={disabled} onChange={(e) => set('contactEmail', e.target.value)} placeholder="exams@school.ac.rw" />
            </Field>
          </div>
        </>
      )}

      {section !== 'details' && (
        <>
          <div className="rounded-md border border-slate-200 bg-slate-50 p-3 space-y-3">
            <div>
              <p className="text-xs font-bold text-slate-800">Wording learners see</p>
              <p className="text-[11px] text-slate-500">Universities say “Year 3 · Programme”; secondary schools say “Senior 5 · Combination”.</p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Student ID is called" htmlFor="label-id">
                <input id="label-id" className={inputClass} value={draft.labels.studentId} disabled={disabled} onChange={(e) => setLabel('studentId', e.target.value)} />
              </Field>
              <Field label="Level is called" htmlFor="label-level">
                <input id="label-level" className={inputClass} value={draft.labels.level} disabled={disabled} onChange={(e) => setLabel('level', e.target.value)} />
              </Field>
              <Field label="Study group is called" htmlFor="label-group">
                <input id="label-group" className={inputClass} value={draft.labels.group} disabled={disabled} onChange={(e) => setLabel('group', e.target.value)} />
              </Field>
              <Field label="Division is called" htmlFor="label-division">
                <input id="label-division" className={inputClass} value={draft.labels.division} disabled={disabled} onChange={(e) => setLabel('division', e.target.value)} />
              </Field>
            </div>
            {errors.labels && <p className="text-[11px] font-semibold text-red-600">{errors.labels}</p>}
            <Field label="Levels offered" htmlFor="school-levels" error={errors.levels} hint={`Preview: ${draft.labels.level || 'Level'} ${parseLevels(draft.levels)?.join(`, ${draft.labels.level || 'Level'} `) || '…'}`}>
              <input id="school-levels" className={inputClass} value={draft.levels} disabled={disabled} onChange={(e) => set('levels', e.target.value)} placeholder="1, 2, 3, 4" />
            </Field>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <Field label="Student ID example (optional)" htmlFor="school-hint" hint="Shown under the sign-in field.">
              <input id="school-hint" className={inputClass} value={draft.studentIdHint} maxLength={80} disabled={disabled} onChange={(e) => set('studentIdHint', e.target.value)} placeholder="e.g. 9 digits, e.g. 223452022" />
            </Field>
            <Field label="Student ID format (optional)" htmlFor="school-pattern" error={errors.studentIdPattern} hint={<>A regular expression, e.g. <code>^\d{'{'}9{'}'}$</code>. Empty = letters, digits, / and -.</>}>
              <input id="school-pattern" className={`${inputClass} font-mono`} value={draft.studentIdPattern} maxLength={120} disabled={disabled} onChange={(e) => set('studentIdPattern', e.target.value)} placeholder="^\d{9}$" />
            </Field>
          </div>
        </>
      )}
    </div>
  );
}

/** Logo picker with preview. `value` is a data URL ('' = none). */
export function LogoPicker({
  value,
  onChange,
  name,
  color,
  disabled,
}: {
  value: string;
  onChange: (next: string) => void;
  name: string;
  color: string;
  disabled?: boolean;
}) {
  const inputRef = useRef<HTMLInputElement>(null);
  const [error, setError] = useState('');

  const pick = async (file?: File) => {
    if (!file) return;
    setError('');
    try {
      onChange(await logoFromFile(file));
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'The logo could not be used.');
    } finally {
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="flex items-center gap-3">
      <span className="rounded-md border border-slate-200 bg-white p-1">
        <SchoolLogo institution={{ name: name || 'School', logo: value, primaryColor: color }} className="h-14 w-14 text-lg" />
      </span>
      <div className="space-y-1">
        <div className="flex flex-wrap gap-2">
          <button type="button" className={secondaryButton} disabled={disabled} onClick={() => inputRef.current?.click()}>
            <ImagePlus className="w-3.5 h-3.5" /> {value ? 'Replace logo' : 'Upload logo'}
          </button>
          {value && (
            <button type="button" className={secondaryButton} disabled={disabled} onClick={() => onChange('')}>
              <Trash2 className="w-3.5 h-3.5" /> Remove
            </button>
          )}
        </div>
        <p className={`text-[11px] ${error ? 'text-red-600 font-semibold' : 'text-slate-500'}`}>
          {error || 'PNG, JPG or WebP. Large images are resized automatically. Without a logo, initials are shown.'}
        </p>
        <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => void pick(e.target.files?.[0])} />
      </div>
    </div>
  );
}
