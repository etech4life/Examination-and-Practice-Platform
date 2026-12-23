import { useEffect, useState, type ReactNode } from 'react';
import {
  Timer,
  CloudUpload,
  ListChecks,
  IdCard,
  KeyRound,
  Layers,
  Lock,
  ShieldCheck,
  MonitorSmartphone,
  Database,
  Activity,
  BarChart3,
  MailCheck,
  Globe,
  GraduationCap,
  Briefcase,
} from 'lucide-react';
import image1 from '@/assets/image/image_1.jpg';
import image2 from '@/assets/image/image_2.jpg';
import image3 from '@/assets/image/image_3.jpg';
import { SchoolLogo } from '@/components/brand/Brand';

const PHOTOS = [image1, image2, image3];
import { labelsOf, schoolTypeName, type Institution } from '@/services/platformService';

type Props =
  | { mode: 'student'; step: 1 | 2; school: Institution | null; schools: Institution[]; loading: boolean; accent: string }
  | { mode: 'staff'; step: 1 | 2; accent: string };

function FeatureRow({ icon, title, text }: { icon: ReactNode; title: string; text: string }) {
  return (
    <li className="flex gap-3.5">
      <span className="shrink-0 mt-0.5 text-ur-primary-light">{icon}</span>
      <span className="min-w-0">
        <span className="block text-sm font-semibold text-white">{title}</span>
        <span className="block text-[13px] leading-snug text-white/70">{text}</span>
      </span>
    </li>
  );
}

function DetailRow({ icon, label, value, note }: { icon: ReactNode; label: string; value: string; note?: string }) {
  return (
    <li className="flex items-start gap-3 py-2.5">
      <span className="mt-0.5 shrink-0 text-ur-primary-light">{icon}</span>
      <span className="min-w-0 flex-1">
        <span className="block text-[10px] font-semibold uppercase tracking-[0.1em] text-white/55">{label}</span>
        <span className="block text-sm font-semibold text-white break-words">{value}</span>
        {note && <span className="block text-xs text-white/60 leading-snug">{note}</span>}
      </span>
    </li>
  );
}

/** Stack of partner school logos with a count. */
function SchoolAvatars({ schools, loading }: { schools: Institution[]; loading: boolean }) {
  if (loading) {
    return (
      <div className="flex -space-x-2.5" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="h-11 w-11 rounded-full bg-white/15 ring-2 ring-ur-navy animate-pulse" />
        ))}
      </div>
    );
  }
  const shown = schools.slice(0, 5);
  const extra = schools.length - shown.length;
  return (
    <div className="flex items-center gap-4">
      {shown.length > 0 && (
        <div className="flex -space-x-2.5">
          {shown.map((school) => (
            <span key={school.code} title={school.name} className="h-11 w-11 rounded-full bg-white p-0.5 ring-2 ring-white/30 shadow-lg">
              <SchoolLogo institution={school} className="h-full w-full text-[9px] tracking-tight" rounded="rounded-full" />
            </span>
          ))}
          {extra > 0 && (
            <span className="h-11 w-11 rounded-full bg-white/15 ring-2 ring-white/30 inline-flex items-center justify-center text-xs font-bold text-white">
              +{extra}
            </span>
          )}
        </div>
      )}
      <p className="text-sm leading-snug text-white/80">
        {schools.length ? (
          <>
            <span className="block text-lg font-extrabold text-white tabular-nums">{schools.length}</span>
            {schools.length === 1 ? 'partner school' : 'partner schools'}
          </>
        ) : (
          'Partner schools are being onboarded.'
        )}
      </p>
    </div>
  );
}

/**
 * Context panel beside the sign-in form (desktop/tablet). It follows the
 * form: partner schools while choosing, the chosen school's identity and
 * sign-in wording on step 2, and the staff console's safeguards for staff.
 */
export default function SignInSidePanel(props: Props) {
  const { mode, step, accent } = props;

  let badge: { icon: ReactNode; text: string };
  let body: ReactNode;

  if (mode === 'student' && step === 2 && props.school) {
    const school = props.school;
    const labels = labelsOf(school);
    badge = { icon: <GraduationCap className="w-3.5 h-3.5" />, text: 'Student portal' };
    body = (
      <>
        <div className="flex items-center gap-4">
          <SchoolLogo
            institution={school}
            className="h-[76px] w-[76px] text-lg drop-shadow-[0_6px_16px_rgba(0,0,0,0.35)]"
            rounded="rounded-xl"
          />
          <div className="min-w-0">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-white/55">Signing in to</p>
            <h2 className="text-xl xl:text-2xl font-extrabold leading-tight text-white [text-shadow:0_2px_18px_#00000040]">{school.name}</h2>
            <p className="mt-0.5 text-[13px] text-white/65">
              {schoolTypeName(school.type)}
              {school.city ? ` · ${school.city}` : ''}
              {school.country ? `, ${school.country}` : ''}
            </p>
          </div>
        </div>
        <ul className="mt-7 divide-y divide-white/10 rounded-2xl bg-white/[0.08] ring-1 ring-white/15 backdrop-blur-md px-4">
          <DetailRow icon={<IdCard className="w-4 h-4" />} label="Your ID" value={labels.studentId} note={school.studentIdHint || undefined} />
          <DetailRow icon={<KeyRound className="w-4 h-4" />} label="Password" value="Your student PIN" />
          <DetailRow icon={<Layers className="w-4 h-4" />} label="Modules by" value={`${labels.group} and ${labels.level.toLowerCase()}`} />
          {school.website && (
            <DetailRow icon={<Globe className="w-4 h-4" />} label="Website" value={school.website.replace(/^https?:\/\//, '').replace(/\/$/, '')} />
          )}
        </ul>
        <p className="mt-4 flex items-center gap-2 text-[12px] text-white/65">
          <ShieldCheck className="w-3.5 h-3.5 text-ur-accent shrink-0" />
          Only {school.shortName || school.name} sees your data.
        </p>
      </>
    );
  } else if (mode === 'student') {
    badge = { icon: <GraduationCap className="w-3.5 h-3.5" />, text: 'Student portal' };
    body = (
      <>
        <h2 className="text-2xl xl:text-[2rem] font-extrabold leading-[1.1] tracking-[-0.03em] text-white [text-shadow:0_2px_24px_#00000047]">
          Practise your real exams, <span className="dts-gradient-text">the way exam day feels.</span>
        </h2>
        <div className="mt-6">
          <SchoolAvatars schools={props.schools} loading={props.loading} />
        </div>
        <ul className="mt-8 space-y-5">
          <FeatureRow icon={<Timer className="w-5 h-5" />} title="Server-timed exams" text="Refreshes can’t change the clock." />
          <FeatureRow icon={<CloudUpload className="w-5 h-5" />} title="Answers saved as you go" text="Resume after a dropped connection." />
          <FeatureRow icon={<ListChecks className="w-5 h-5" />} title="Step-by-step review" text="See what to revise next." />
        </ul>
      </>
    );
  } else if (step === 2) {
    badge = { icon: <Briefcase className="w-3.5 h-3.5" />, text: 'Staff console' };
    body = (
      <>
        <MailCheck className="w-11 h-11 text-ur-primary-light" strokeWidth={1.5} />
        <h2 className="mt-5 text-2xl xl:text-[1.75rem] font-extrabold leading-tight tracking-tight text-white">Two-step verification</h2>
        <p className="mt-3 text-sm leading-relaxed text-white/70">
          We emailed a one-time code to the staff address on your account. Each code works once and expires after a few
          minutes.
        </p>
        <ul className="mt-7 space-y-3 text-[13px] text-white/70">
          <li className="flex gap-2.5"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ur-accent" />No email after a minute? Check your spam or junk folder.</li>
          <li className="flex gap-2.5"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ur-accent" />Paste the whole code into the first box to fill all six.</li>
          <li className="flex gap-2.5"><span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-ur-accent" />Never share the code, even with the platform team.</li>
        </ul>
      </>
    );
  } else {
    badge = { icon: <Briefcase className="w-3.5 h-3.5" />, text: 'Staff console' };
    body = (
      <>
        <h2 className="text-2xl xl:text-[1.75rem] font-extrabold leading-tight tracking-tight text-white">
          Run your school’s exams from one console.
        </h2>
        <p className="mt-3 text-sm text-white/70">For administrators, lecturers and teachers.</p>
        <ul className="mt-8 space-y-5">
          <FeatureRow icon={<Database className="w-5 h-5" />} title="Question bank and import" text="Write or import in one step." />
          <FeatureRow icon={<Activity className="w-5 h-5" />} title="Live integrity monitoring" text="Exams and tab switches, live." />
          <FeatureRow icon={<BarChart3 className="w-5 h-5" />} title="Results and readiness" text="Scores, weak topics, certificates." />
        </ul>
      </>
    );
  }

  return (
    <aside className="relative hidden md:flex flex-col overflow-hidden p-8 lg:p-10 text-white bg-ur-navy-deep">
      {/* Background: slow photo crossfade under a drifting wash in the school colour */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <PhotoSlideshow />
        <div
          className="absolute inset-0 animate-gradient-pan transition-[background-image] duration-700"
          style={{
            backgroundImage: `linear-gradient(135deg, ${accent}e6 0%, #0D1B38e0 30%, ${accent}b3 55%, #142851e6 80%, ${accent}d9 100%)`,
          }}
        />
        <div className="absolute inset-0 bg-gradient-to-t from-ur-navy-deep/90 via-ur-navy-deep/20 to-transparent" />
        <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full border border-white/10" />
        <div className="absolute -right-10 -top-10 h-44 w-44 rounded-full border border-white/10" />
      </div>

      <span className="relative inline-flex w-fit items-center gap-1.5 rounded-full bg-white/15 ring-1 ring-white/20 px-3 py-1 text-[11px] font-semibold text-white backdrop-blur-md">
        {badge.icon}
        {badge.text}
      </span>

      <div key={`${mode}-${step}`} className="relative my-auto py-8 animate-[fadeIn_.35s_ease-out] motion-reduce:animate-none">
        {body}
      </div>

      <ul className="relative grid grid-cols-3 gap-3 border-t border-white/15 pt-5 text-[11px] leading-snug text-white/75">
        <li className="flex flex-col gap-1.5">
          <Lock className="w-4 h-4 text-ur-primary-light" />
          Encrypted connection
        </li>
        <li className="flex flex-col gap-1.5">
          <ShieldCheck className="w-4 h-4 text-ur-primary-light" />
          Two-step for staff
        </li>
        <li className="flex flex-col gap-1.5">
          <MonitorSmartphone className="w-4 h-4 text-ur-primary-light" />
          One session per account
        </li>
      </ul>
    </aside>
  );
}

/** Crossfading background photos with a slow zoom (static for reduced motion). */
function PhotoSlideshow() {
  const [index, setIndex] = useState(0);
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
    const timer = setInterval(() => setIndex((i) => (i + 1) % PHOTOS.length), 6000);
    return () => clearInterval(timer);
  }, []);
  return (
    <>
      {PHOTOS.map((src, i) => (
        <img
          key={src}
          src={src}
          alt=""
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-[1500ms] ease-in-out motion-safe:animate-kenburns ${
            i === index ? 'opacity-100' : 'opacity-0'
          }`}
        />
      ))}
    </>
  );
}
