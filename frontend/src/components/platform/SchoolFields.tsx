import { useRef, useState } from 'react';
import { Building2, Check, GraduationCap, ImagePlus, School, Trash2, Wrench, type LucideIcon } from 'lucide-react';
import { Field, inputClass, secondaryButton } from '@/components/staff/ui';
import { SchoolLogo } from '@/components/brand/Brand';
import { OWNERSHIP_OPTIONS, SCHOOL_TYPE_PROFILES, logoFromFile } from '@/services/platformAdminService';
import type { InstitutionLabels, SchoolType } from '@/services/platformService';
import { draftForType, parseLevels, type DraftErrors, type SchoolDraft } from './schoolDraft';

// Editable school fields shared by "Register a school" and "Manage school".
// The type of school drives everything else: wording, levels, calendar and
// the official reference asked for.

type Props = {
  draft: SchoolDraft;
  onChange: (next: SchoolDraft) => void;
  errors: DraftErrors;
  disabled?: boolean;
  /** Show only one group of fields. */
  section?: 'details' | 'wording' | 'all';
  /** Ask before switching type on an existing school. */
  confirmTypeChange?: boolean;
};

const TYPE_ICONS: Record<SchoolType, LucideIcon> = { university: GraduationCap, tvet: Wrench, secondary: School };
const ROMAN = ['I', 'II', 'III', 'IV'];

function SectionTitle({ title, hint }: { title: string; hint?: string }) {
  return (
    <div className="pt-1">
      <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">{title}</p>
      {hint && <p className="text-[11px] text-slate-500 mt-0.5">{hint}</p>}
    </div>
  );
}

export function SchoolTypePicker({
  value,
  onPick,
  disabled,
}: {
  value: SchoolType;
  onPick: (type: SchoolType) => void;
  disabled?: boolean;
}) {
  return (
    <fieldset>
      <legend className="text-xs font-bold text-slate-700 mb-1.5">Type of school</legend>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
        {(Object.keys(SCHOOL_TYPE_PROFILES) as SchoolType[]).map((type) => {
          const profile = SCHOOL_TYPE_PROFILES[type];
          const Icon = TYPE_ICONS[type];
          const active = value === type;
          return (
            <label
              key={type}
              className={`relative flex flex-col gap-1.5  border p-3 cursor-pointer transition-colors ${
                active ? 'border-ur-primary bg-ur-primary-soft/60 ring-1 ring-ur-primary/40' : 'border-slate-200 hover:border-slate-300 hover:bg-slate-50'
              } ${disabled ? 'opacity-60 cursor-not-allowed' : ''}`}
            >
              <input type="radio" name="school-type" className="sr-only" checked={active} disabled={disabled} onChange={() => onPick(type)} />
              <span className="flex items-center justify-between">
                <span className={`w-8 h-8  grid place-items-center ${active ? 'bg-ur-primary text-white' : 'bg-slate-100 text-slate-600'}`}>
                  <Icon className="w-4 h-4" />
                </span>
                {active && <Check className="w-4 h-4 text-ur-primary" aria-hidden />}
              </span>
              <span className="text-xs font-bold text-slate-900">{profile.name}</span>
              <span className="text-[11px] leading-snug text-slate-500">{profile.description}</span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}

export function SchoolDetailsFields({ draft, onChange, errors, disabled, section = 'all', confirmTypeChange }: Props) {
  const profile = SCHOOL_TYPE_PROFILES[draft.type];
  const set = <K extends keyof SchoolDraft>(key: K, value: SchoolDraft[K]) => onChange({ ...draft, [key]: value });
  const setLabel = (key: keyof InstitutionLabels, value: string) => onChange({ ...draft, labels: { ...draft.labels, [key]: value } });

  const switchType = (type: SchoolType) => {
    if (type === draft.type) return;
    if (
      confirmTypeChange &&
      !window.confirm(`Switch to ${SCHOOL_TYPE_PROFILES[type].name}? Its wording, levels and calendar replace the current ones. Save to apply.`)
    ) {
      return;
    }
    // A new type brings its own structure; identity and contact stay.
    onChange(draftForType(type, draft));
  };

  const levels = parseLevels(draft.levels) || [];
  const toggleLevel = (level: number) => {
    const next = levels.includes(level) ? levels.filter((l) => l !== level) : [...levels, level].sort((a, b) => a - b);
    set('levels', next.join(', '));
  };
  const levelWord = draft.labels.level || 'Level';
  const periodWord = draft.labels.period || 'Semester';

  return (
    <div className="space-y-5">
      {section !== 'wording' && (
        <>
          <SchoolTypePicker value={draft.type} onPick={switchType} disabled={disabled} />

          <div className="space-y-3">
            <SectionTitle title="Identity" />
            <div className="grid grid-cols-1 sm:grid-cols-[2fr_1fr] gap-3">
              <Field label="Full name" htmlFor="school-name" error={errors.name}>
                <input id="school-name" className={inputClass} value={draft.name} disabled={disabled} onChange={(e) => set('name', e.target.value)} placeholder={draft.type === 'secondary' ? 'e.g. Lycée de Kigali' : draft.type === 'tvet' ? 'e.g. IPRC Musanze' : 'e.g. Kigali Independent University'} />
              </Field>
              <Field label="Short name" htmlFor="school-short" error={errors.shortName} hint="On certificates and headers.">
                <input id="school-short" className={inputClass} value={draft.shortName} maxLength={30} disabled={disabled} onChange={(e) => set('shortName', e.target.value)} placeholder={draft.type === 'secondary' ? 'e.g. LDK' : 'e.g. ULK'} />
              </Field>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Ownership" htmlFor="school-ownership" error={errors.ownership}>
                <select id="school-ownership" className={inputClass} value={draft.ownership} disabled={disabled} onChange={(e) => set('ownership', e.target.value as SchoolDraft['ownership'])}>
                  <option value="">Choose…</option>
                  {OWNERSHIP_OPTIONS.map((o) => (
                    <option key={o.value} value={o.value}>{o.label}</option>
                  ))}
                </select>
              </Field>
              <Field label={`${profile.accreditation.label} (optional)`} htmlFor="school-accr" hint={profile.accreditation.hint}>
                <input id="school-accr" className={`${inputClass} font-mono`} value={draft.accreditationRef} maxLength={60} disabled={disabled} onChange={(e) => set('accreditationRef', e.target.value)} placeholder={profile.accreditation.placeholder} />
              </Field>
            </div>
          </div>

          <div className="space-y-3">
            <SectionTitle title="Location & contact" hint="Used by the platform team only; not shown to learners." />
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <Field label="District" htmlFor="school-district" error={errors.district}>
                <input id="school-district" className={inputClass} value={draft.district} disabled={disabled} onChange={(e) => set('district', e.target.value)} placeholder="e.g. Gasabo" />
              </Field>
              <Field label="City or town" htmlFor="school-city" error={errors.city}>
                <input id="school-city" className={inputClass} value={draft.city} disabled={disabled} onChange={(e) => set('city', e.target.value)} placeholder="e.g. Kigali" />
              </Field>
              <Field label="Country" htmlFor="school-country">
                <input id="school-country" className={inputClass} value={draft.country} disabled={disabled} onChange={(e) => set('country', e.target.value)} />
              </Field>
            </div>
            <Field label="Postal address (optional)" htmlFor="school-address">
              <input id="school-address" className={inputClass} value={draft.address} maxLength={160} disabled={disabled} onChange={(e) => set('address', e.target.value)} placeholder="e.g. KG 7 Ave, P.O. Box 3900" />
            </Field>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Office email" htmlFor="school-mail" error={errors.contactEmail}>
                <input id="school-mail" type="email" className={inputClass} value={draft.contactEmail} disabled={disabled} onChange={(e) => set('contactEmail', e.target.value)} placeholder={draft.type === 'secondary' ? 'info@school.rw' : 'registrar@school.ac.rw'} />
              </Field>
              <Field label="Phone" htmlFor="school-phone" error={errors.phone}>
                <input id="school-phone" type="tel" className={inputClass} value={draft.phone} disabled={disabled} onChange={(e) => set('phone', e.target.value)} placeholder="+250 788 123 456" />
              </Field>
              <Field label="Website (optional)" htmlFor="school-web" error={errors.website}>
                <input id="school-web" className={inputClass} value={draft.website} disabled={disabled} onChange={(e) => set('website', e.target.value)} placeholder="https://" />
              </Field>
              <Field label="Staff email domain (optional)" htmlFor="school-domain" error={errors.emailDomain} hint="e.g. school.ac.rw: staff addresses end with it.">
                <input id="school-domain" className={inputClass} value={draft.emailDomain} disabled={disabled} onChange={(e) => set('emailDomain', e.target.value)} placeholder="school.ac.rw" />
              </Field>
            </div>
          </div>

          <div className="space-y-3">
            <SectionTitle title="Brand" />
            <Field label="Brand colour" htmlFor="school-colour" error={errors.primaryColor} hint="Used on the school’s pages and certificates.">
              <div className="flex gap-2 max-w-xs">
                <input type="color" aria-label="Pick brand colour" value={/^#[0-9A-Fa-f]{6}$/.test(draft.primaryColor) ? draft.primaryColor : '#00618B'} disabled={disabled} onChange={(e) => set('primaryColor', e.target.value.toUpperCase())} className="h-9 w-10 border border-slate-300 bg-white p-0.5 cursor-pointer" />
                <input id="school-colour" className={`${inputClass} font-mono`} value={draft.primaryColor} disabled={disabled} onChange={(e) => set('primaryColor', e.target.value)} />
              </div>
            </Field>
          </div>
        </>
      )}

      {section !== 'details' && (
        <>
          <div className="flex items-center gap-2 border border-ur-primary/30 bg-ur-primary-soft/50 px-3 py-2 text-[11px] text-slate-700">
            <Building2 className="w-3.5 h-3.5 text-ur-primary shrink-0" />
            Structure for a <strong className="font-bold">{profile.name.toLowerCase()}</strong>. Change the type on the Details step to use another structure.
          </div>

          <div className="space-y-3">
            <SectionTitle title="Levels" hint={`Which ${levelWord.toLowerCase()}s learners can be in.`} />
            <div className="flex flex-wrap gap-1.5">
              {profile.levelPresets.map((preset) => {
                const on = preset.levels.join(',') === levels.join(',');
                return (
                  <button
                    key={preset.label}
                    type="button"
                    disabled={disabled}
                    onClick={() => set('levels', preset.levels.join(', '))}
                    className={`h-7 px-2.5  border text-[11px] font-bold cursor-pointer ${on ? 'border-ur-primary bg-ur-primary text-white' : 'border-slate-300 text-slate-600 hover:bg-slate-50'}`}
                  >
                    {preset.label}
                  </button>
                );
              })}
            </div>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5" role="group" aria-label="Levels offered">
              {[1, 2, 3, 4, 5, 6].map((level) => {
                const on = levels.includes(level);
                return (
                  <button
                    key={level}
                    type="button"
                    aria-pressed={on}
                    disabled={disabled}
                    onClick={() => toggleLevel(level)}
                    className={`h-9  border text-xs font-bold cursor-pointer transition-colors ${on ? 'border-ur-primary-dark bg-ur-primary-dark text-white' : 'border-slate-200 text-slate-500 hover:border-slate-300'}`}
                  >
                    {levelWord} {level}
                  </button>
                );
              })}
            </div>
            {errors.levels && <p className="text-[11px] font-semibold text-red-600">{errors.levels}</p>}
          </div>

          <div className="space-y-3">
            <SectionTitle title="Academic calendar" />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="The year is divided into" htmlFor="school-period">
                <select id="school-period" className={inputClass} value={periodWord} disabled={disabled} onChange={(e) => setLabel('period', e.target.value)}>
                  <option value="Semester">Semesters</option>
                  <option value="Term">Terms</option>
                  <option value="Trimester">Trimesters</option>
                </select>
              </Field>
              <Field label={`${periodWord}s per year`} htmlFor="school-periods" error={errors.periodsPerYear} hint={`Preview: ${ROMAN.slice(0, draft.periodsPerYear).map((r) => `${periodWord} ${r}`).join(' · ')}`}>
                <select id="school-periods" className={inputClass} value={draft.periodsPerYear} disabled={disabled} onChange={(e) => set('periodsPerYear', Number(e.target.value))}>
                  {[1, 2, 3, 4].map((n) => (
                    <option key={n} value={n}>{n}</option>
                  ))}
                </select>
              </Field>
            </div>
          </div>

          <div className="space-y-3">
            <SectionTitle title="Wording learners see" hint={`A ${profile.name.toLowerCase()} usually says “${profile.labels.level} ${profile.levels[profile.levels.length - 1]} · ${profile.labels.group}”.`} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="Student ID is called" htmlFor="label-id">
                <input id="label-id" className={inputClass} value={draft.labels.studentId} disabled={disabled} onChange={(e) => setLabel('studentId', e.target.value)} />
              </Field>
              <Field label="Level is called" htmlFor="label-level">
                <input id="label-level" className={inputClass} value={draft.labels.level} disabled={disabled} onChange={(e) => setLabel('level', e.target.value)} />
              </Field>
              <Field label="Study group is called" htmlFor="label-group" hint={`e.g. ${profile.groupExamples}`}>
                <input id="label-group" className={inputClass} value={draft.labels.group} disabled={disabled} onChange={(e) => setLabel('group', e.target.value)} />
              </Field>
              <Field label="Division is called" htmlFor="label-division" hint={profile.divisionExamples}>
                <input id="label-division" className={inputClass} value={draft.labels.division} disabled={disabled} onChange={(e) => setLabel('division', e.target.value)} />
              </Field>
            </div>
            {errors.labels && <p className="text-[11px] font-semibold text-red-600">{errors.labels}</p>}
          </div>

          <div className="space-y-3">
            <SectionTitle title="Sign-in" hint={`How learners enter their ${draft.labels.studentId.toLowerCase()}.`} />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <Field label="ID example (optional)" htmlFor="school-hint" hint="Shown under the sign-in field.">
                <input id="school-hint" className={inputClass} value={draft.studentIdHint} maxLength={80} disabled={disabled} onChange={(e) => set('studentIdHint', e.target.value)} placeholder={profile.studentIdPlaceholder} />
              </Field>
              <Field label="ID format (optional)" htmlFor="school-pattern" error={errors.studentIdPattern} hint={<>A regular expression, e.g. <code>^\d{'{'}9{'}'}$</code>. Empty = letters, digits, / and -.</>}>
                <input id="school-pattern" className={`${inputClass} font-mono`} value={draft.studentIdPattern} maxLength={120} disabled={disabled} onChange={(e) => set('studentIdPattern', e.target.value)} placeholder="^\d{9}$" />
              </Field>
            </div>
            <label className="flex items-start gap-3 border border-slate-200 p-3 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.selfSignup}
                disabled={disabled}
                onChange={(e) => set('selfSignup', e.target.checked)}
                className="mt-0.5 w-4 h-4 accent-ur-primary cursor-pointer"
              />
              <span>
                <span className="block text-xs font-bold text-slate-800">Learners can create their own account</span>
                <span className="block text-[11px] text-slate-500">New accounts wait until a school admin accepts them in Students. Leave off when the school registers every learner.</span>
              </span>
            </label>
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

  const [lowRes, setLowRes] = useState(false);

  const pick = async (file?: File) => {
    if (!file) return;
    setError('');
    setLowRes(false);
    try {
      const url = await logoFromFile(file);
      // Below ~400 px the logo prints soft on an A4 certificate.
      const img = new Image();
      img.onload = () => setLowRes(Math.max(img.naturalWidth, img.naturalHeight) < 400);
      img.src = url;
      onChange(url);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : 'The logo could not be used.');
    } finally {
      if (inputRef.current) inputRef.current.value = '';
    }
  };

  return (
    <div className="flex items-center gap-3">
      <span className="border border-slate-200 bg-white p-1">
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
        <p className={`text-[11px] ${error ? 'text-red-600 font-semibold' : lowRes ? 'text-amber-700 font-semibold' : 'text-slate-500'}`}>
          {error ||
            (lowRes
              ? 'This logo is small and may look blurry on printed certificates. Use one at least 800 px wide if you have it.'
              : 'PNG, JPG or WebP, ideally 800 px or wider (a transparent PNG prints best). Without a logo, initials are shown.')}
        </p>
        <input ref={inputRef} type="file" accept="image/png,image/jpeg,image/webp" className="hidden" onChange={(e) => void pick(e.target.files?.[0])} />
      </div>
    </div>
  );
}
