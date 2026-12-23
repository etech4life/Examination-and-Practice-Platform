import { useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowRight, GraduationCap, MapPin, School, Search, SearchX, X } from 'lucide-react';
import { useSchools } from '@/hooks/useSchools';
import { SchoolLogo } from '@/components/brand/Brand';
import { schoolTypeName, type Institution } from '@/services/platformService';

const MAX_RESULTS = 5;

/** Wraps the part of `text` that matches `query` in a highlight. */
function highlight(text: string, query: string): ReactNode {
  const q = query.trim();
  if (!q) return text;
  const i = text.toLowerCase().indexOf(q.toLowerCase());
  if (i < 0) return text;
  return (
    <>
      {text.slice(0, i)}
      <mark className="bg-ur-primary-soft text-ur-ink rounded-sm px-px">{text.slice(i, i + q.length)}</mark>
      {text.slice(i + q.length)}
    </>
  );
}

/** School search: results appear only while typing; picking one opens its sign-in page. */
export default function SchoolFinder() {
  const navigate = useNavigate();
  const { schools, loading, error } = useSchools();
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listId = useId();
  const q = query.trim().toLowerCase();

  const matches = useMemo(
    () =>
      q
        ? schools
            .filter((s) => [s.name, s.shortName, s.code, s.city || ''].some((f) => f.toLowerCase().includes(q)))
            .slice(0, MAX_RESULTS)
        : [],
    [schools, q]
  );

  const open = (school: Institution) => navigate(`/login?school=${encodeURIComponent(school.code)}`);

  const onKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Escape') {
      setQuery('');
      return;
    }
    if (!matches.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActive((i) => (i + 1) % matches.length);
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActive((i) => (i - 1 + matches.length) % matches.length);
    } else if (e.key === 'Enter') {
      e.preventDefault();
      open(matches[active] ?? matches[0]);
    }
  };

  const showList = matches.length > 0;

  return (
    <div className="w-full rounded-2xl bg-white text-black shadow-[0_20px_40px_-12px_#0000004d] ring-1 ring-ur-border overflow-hidden">
      <div className="p-5 sm:p-6">
        <p className="text-[11px] font-bold uppercase tracking-[0.1em] text-ur-ink">Student sign-in</p>
        <h2 className="mt-1 text-xl font-extrabold">Find your school</h2>

        <div className="relative mt-4">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-[18px] h-[18px] text-slate-400 pointer-events-none" />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded={showList}
            aria-controls={listId}
            aria-activedescendant={showList ? `${listId}-${active}` : undefined}
            aria-autocomplete="list"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActive(0);
            }}
            onKeyDown={onKeyDown}
            placeholder="Search by name, code or city"
            aria-label="Search for your school or university"
            autoComplete="off"
            className="w-full rounded-full border-[1.5px] border-[#E2E5EA] bg-[#F7F9FC] pl-10 pr-10 py-3 text-sm placeholder:text-slate-400 transition-[border-color,box-shadow,background-color] focus:bg-white focus:outline-none focus:border-ur-primary focus:shadow-[0_0_0_3px_#23a8de24]"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                inputRef.current?.focus();
              }}
              aria-label="Clear search"
              className="absolute right-2.5 top-1/2 -translate-y-1/2 h-7 w-7 rounded-full bg-slate-100 hover:bg-slate-200 text-slate-500 hover:text-black flex items-center justify-center cursor-pointer transition-colors"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          )}
        </div>

        {/* Results: only while searching */}
        {q && (
          <div className="mt-3">
            {loading && <p className="px-1 py-3 text-xs text-ur-muted">Loading schools…</p>}

            {!loading && error && (
              <Notice title="The school list could not be loaded">Check your connection and try again.</Notice>
            )}

            {!loading && !error && !matches.length && (
              <Notice title={`No school matches “${query.trim()}”`}>Try the school’s short code or city.</Notice>
            )}

            {showList && (
              <ul id={listId} role="listbox" aria-label="Matching schools" className="space-y-0.5">
                {matches.map((school, index) => {
                  const isActive = index === active;
                  return (
                    <li key={school.code} role="presentation">
                      <button
                        type="button"
                        id={`${listId}-${index}`}
                        role="option"
                        aria-selected={isActive}
                        tabIndex={-1}
                        onMouseEnter={() => setActive(index)}
                        onClick={() => open(school)}
                        className={`w-full flex items-center gap-3 rounded-xl px-2.5 py-2 text-left cursor-pointer transition-colors ${
                          isActive ? 'bg-ur-primary-soft' : 'hover:bg-slate-50'
                        }`}
                      >
                        <SchoolLogo institution={school} className="h-9 w-9 text-xs" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate text-sm font-semibold">{highlight(school.name, query)}</span>
                          <span className="mt-0.5 flex items-center gap-3 text-[11.5px] text-ur-muted">
                            <span className="inline-flex items-center gap-1">
                              {school.type === 'secondary' ? <School className="w-3 h-3" /> : <GraduationCap className="w-3 h-3" />}
                              {schoolTypeName(school.type)}
                            </span>
                            {school.city && (
                              <span className="inline-flex items-center gap-1 truncate">
                                <MapPin className="w-3 h-3 shrink-0" />
                                {highlight(school.city, query)}
                              </span>
                            )}
                          </span>
                        </span>
                        <ArrowRight className={`w-4 h-4 shrink-0 transition-all ${isActive ? 'text-ur-ink translate-x-0.5' : 'text-slate-300'}`} />
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        )}

        <p className="mt-4 text-xs text-ur-muted">
          School not listed?{' '}
          <a href="#for-schools" className="font-semibold text-ur-ink hover:underline">
            Bring your school
          </a>
        </p>
      </div>
    </div>
  );
}

function Notice({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="flex items-start gap-2.5 rounded-xl bg-slate-50 px-3.5 py-3">
      <SearchX className="w-4 h-4 mt-0.5 shrink-0 text-slate-400" />
      <span>
        <span className="block text-[13px] font-semibold text-black">{title}</span>
        <span className="block text-xs text-ur-muted">{children}</span>
      </span>
    </div>
  );
}
