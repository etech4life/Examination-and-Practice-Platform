import { useEffect, useId, useMemo, useRef, useState } from 'react';
import { Check, ChevronDown, GraduationCap, RefreshCw, School, Search } from 'lucide-react';

/** Small illustration for "no schools yet": a campus building and a magnifier. */
function EmptySchoolsArt() {
  return (
    <svg viewBox="0 0 160 104" className="mx-auto h-24 w-auto" aria-hidden="true">
      <ellipse cx="80" cy="96" rx="62" ry="6" fill="#e2e8f0" />
      <rect x="34" y="40" width="72" height="54" rx="4" fill="#f1f5f9" stroke="#cbd5e1" strokeWidth="2" />
      <path d="M28 42 70 18l42 24z" fill="#e2e8f0" stroke="#cbd5e1" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="70" cy="31" r="5" fill="#fff" stroke="#cbd5e1" strokeWidth="2" />
      {[44, 60, 76, 92].map((x) => (
        <rect key={x} x={x - 4} y="52" width="8" height="30" rx="2" fill="#fff" stroke="#cbd5e1" strokeWidth="1.5" />
      ))}
      <rect x="62" y="78" width="16" height="16" rx="2" fill="#cbd5e1" />
      <circle cx="116" cy="56" r="17" fill="#fff" stroke="#23A8DE" strokeWidth="4" />
      <path d="M128 69l13 13" stroke="#23A8DE" strokeWidth="6" strokeLinecap="round" />
      <path d="M110 52q6-6 12 0" fill="none" stroke="#23A8DE" strokeOpacity=".35" strokeWidth="3" strokeLinecap="round" />
    </svg>
  );
}
import { SchoolLogo } from './Brand';
import { schoolTypeName, type Institution } from '@/services/platformService';

type Props = {
  schools: Institution[];
  value: Institution | null;
  onChange: (school: Institution) => void;
  disabled?: boolean;
  loading?: boolean;
  error?: string;
  /** Start with the list open (no school chosen yet). */
  defaultOpen?: boolean;
  /** Offered when the list is empty, to load it again. */
  onRetry?: () => void;
  /** Keep the list open after a pick (no collapsed "Change" button). */
  alwaysOpen?: boolean;
  /** Focus the search box when mounted. */
  autoFocus?: boolean;
};

// Searchable school chooser (ARIA combobox + listbox). Typing filters by
// name, short name, code or city; arrow keys and Enter pick a school.
export default function SchoolPicker({ schools, value, onChange, disabled, loading, error, defaultOpen, onRetry, alwaysOpen, autoFocus }: Props) {
  const [open, setOpen] = useState(Boolean(defaultOpen || alwaysOpen));
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const rootRef = useRef<HTMLDivElement>(null);
  const listId = useId();

  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return [];
    return schools.filter((school) =>
      [school.name, school.shortName, school.code, school.city || ''].some((field) => field.toLowerCase().includes(q))
    );
  }, [schools, query]);

  useEffect(() => {
    if (autoFocus && open) inputRef.current?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!open || alwaysOpen) return;
    const onPointer = (event: PointerEvent) => {
      if (value && rootRef.current && !rootRef.current.contains(event.target as Node)) setOpen(false);
    };
    document.addEventListener('pointerdown', onPointer);
    return () => document.removeEventListener('pointerdown', onPointer);
  }, [open, value, alwaysOpen]);

  const choose = (school: Institution) => {
    onChange(school);
    if (!alwaysOpen) setOpen(false);
    setQuery('');
  };

  const openList = () => {
    if (disabled) return;
    setOpen(true);
    setActive(0);
    requestAnimationFrame(() => inputRef.current?.focus());
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((index) => Math.min(index + 1, Math.max(matches.length - 1, 0)));
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((index) => Math.max(index - 1, 0));
    } else if (event.key === 'Enter') {
      event.preventDefault();
      if (matches[active]) choose(matches[active]);
    } else if (event.key === 'Escape' && value && !alwaysOpen) {
      event.preventDefault();
      setOpen(false);
      setQuery('');
    }
  };

  const border = error ? 'border-red-500' : 'border-slate-300';

  if (!open && value) {
    return (
      <button
        type="button"
        onClick={openList}
        disabled={disabled}
        className={`w-full flex items-center gap-3 rounded-lg border ${border} bg-white px-3 py-2.5 text-left hover:border-slate-400 focus:outline-none focus-visible:ring-2 focus-visible:ring-ur-primary/30 disabled:bg-slate-50 cursor-pointer`}
        aria-label={`School: ${value.name}. Change school`}
      >
        <SchoolLogo institution={value} className="h-9 w-9" />
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-bold text-black">{value.name}</span>
          <span className="block truncate text-[11px] text-black/55">
            {schoolTypeName(value.type)}
            {value.city ? ` · ${value.city}` : ''}
          </span>
        </span>
        <span className="text-[11px] font-bold text-ur-ink shrink-0 inline-flex items-center gap-0.5">
          Change <ChevronDown className="w-3.5 h-3.5" />
        </span>
      </button>
    );
  }

  // Results show only while searching (plus the "no schools yet" notice).
  const searching = query.trim().length > 0;
  const noSchools = !loading && !error && !schools.length;
  const showResults = searching || noSchools;

  return (
    <div ref={rootRef} className={`rounded-xl border ${border} bg-white overflow-hidden focus-within:ring-2 focus-within:ring-ur-primary/15`}>
      <div className={`relative ${showResults ? 'border-b border-slate-100' : ''}`}>
        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400 pointer-events-none" />
        <input
          ref={inputRef}
          type="text"
          role="combobox"
          aria-expanded={showResults}
          aria-controls={listId}
          aria-activedescendant={matches[active] ? `${listId}-${matches[active].code}` : undefined}
          aria-autocomplete="list"
          aria-label="Search for your school or university"
          autoComplete="off"
          spellCheck={false}
          disabled={disabled || noSchools}
          value={query}
          onChange={(event) => {
            setQuery(event.target.value);
            setActive(0);
          }}
          onKeyDown={onKeyDown}
          placeholder={noSchools ? 'No schools to search yet' : 'Search your school or university'}
          className="w-full pl-10 pr-3 py-3.5 text-sm text-black placeholder:text-slate-400 focus:outline-none disabled:bg-slate-50 disabled:cursor-not-allowed"
        />
      </div>
      {showResults && (
      <ul id={listId} role="listbox" aria-label="Schools" className="max-h-72 overflow-y-auto p-1.5">
        {loading && searching &&
          [0, 1, 2].map((i) => (
            <li key={i} className="flex items-center gap-3 px-3 py-2 animate-pulse" aria-hidden="true">
              <span className="h-8 w-8 rounded-md bg-slate-200" />
              <span className="flex-1 space-y-1.5">
                <span className="block h-3 w-2/3 rounded bg-slate-200" />
                <span className="block h-2.5 w-1/3 rounded bg-slate-100" />
              </span>
            </li>
          ))}
        {noSchools && (
          <li className="px-6 py-6 text-center">
            <EmptySchoolsArt />
            <span className="mt-3 block text-base font-bold text-black">No schools are open for sign-in yet</span>
            <span className="mt-1 mx-auto block max-w-xs text-xs text-black/60 leading-relaxed">
              Your school is not on the platform yet. Ask your examinations office, or bring your school on board.
            </span>
            <a
              href="/#for-schools"
              className="mt-4 mr-2 inline-flex items-center gap-1.5 rounded-full bg-ur-primary px-4 py-2 text-xs font-semibold text-white hover:bg-ur-primary-hover"
            >
              Bring your school
            </a>
            {onRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="mt-4 inline-flex items-center gap-1.5 rounded-full border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-black/75 shadow-xs hover:bg-slate-50 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                Try again
              </button>
            )}
          </li>
        )}
        {!loading && schools.length > 0 && !matches.length && (
          <li className="px-3 py-4 text-xs text-black/60 leading-relaxed">
            No school matches “<span className="font-semibold text-black">{query.trim()}</span>”. Check the spelling, or
            try the school’s short name or city.
          </li>
        )}
        {matches.map((school, index) => {
          const selected = value?.code === school.code;
          return (
            <li
              key={school.code}
              id={`${listId}-${school.code}`}
              role="option"
              aria-selected={selected}
              onPointerDown={(event) => event.preventDefault()}
              onClick={() => choose(school)}
              onMouseEnter={() => setActive(index)}
              className={`flex items-center gap-3 rounded-lg px-3 py-2.5 cursor-pointer transition-colors ${index === active ? 'bg-sky-50' : ''}`}
            >
              <SchoolLogo institution={school} className="h-10 w-10 text-xs" rounded="rounded-lg" />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm font-semibold text-black">{school.name}</span>
                <span className="flex items-center gap-1 text-[11px] text-black/55">
                  {school.type === 'secondary' ? <School className="w-3 h-3" /> : <GraduationCap className="w-3 h-3" />}
                  {schoolTypeName(school.type)}
                  {school.city ? ` · ${school.city}` : ''}
                </span>
              </span>
              {selected && <Check className="w-4 h-4 text-ur-ink shrink-0" />}
            </li>
          );
        })}
      </ul>
      )}
    </div>
  );
}
