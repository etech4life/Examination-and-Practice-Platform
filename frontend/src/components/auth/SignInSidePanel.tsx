import { useEffect, useState, type ReactNode } from 'react';
import { Timer, CloudUpload, ListChecks, IdCard, KeyRound, ShieldCheck, Database, Activity, BarChart3, MailCheck, GraduationCap, Briefcase } from 'lucide-react';
import image1 from '@/assets/image/image_1.jpg';
import image2 from '@/assets/image/image_2.jpg';
import image3 from '@/assets/image/image_3.jpg';
import { SchoolLogo } from '@/components/brand/Brand';
import { labelsOf, schoolTypeName, type Institution } from '@/services/platformService';

const PHOTOS = [image1, image2, image3];

type Props =
  | { mode: 'student'; step: 1 | 2; school: Institution | null; schools: Institution[]; loading: boolean; accent: string }
  | { mode: 'staff'; step: 1 | 2; accent: string };

function FeatureRow({ icon, title }: { icon: ReactNode; title: string }) {
  return (
    <li className="flex items-center gap-3 py-3 text-sm font-semibold text-white">
      <span className="shrink-0 text-ur-primary-light">{icon}</span>
      {title}
    </li>
  );
}

function DetailRow({ icon, label, value }: { icon: ReactNode; label: string; value: string }) {
  return (
    <li className="flex items-center gap-3 py-3">
      <span className="shrink-0 text-ur-primary-light">{icon}</span>
      <span className="text-[11px] font-semibold uppercase tracking-[0.1em] text-white/55 w-14 shrink-0">{label}</span>
      <span className="min-w-0 text-sm font-semibold text-white break-words">{value}</span>
    </li>
  );
}

/** Stack of partner school logos with a count. */
function SchoolAvatars({ schools, loading }: { schools: Institution[]; loading: boolean }) {
  if (loading) {
    return (
      <div className="flex -space-x-2" aria-hidden="true">
        {[0, 1, 2, 3].map((i) => (
          <span key={i} className="h-10 w-10 bg-white/15 ring-2 ring-ur-navy animate-pulse" />
        ))}
      </div>
    );
  }
  if (!schools.length) return null;
  const shown = schools.slice(0, 5);
  const extra = schools.length - shown.length;
  return (
    <div className="flex items-center gap-3">
      <div className="flex -space-x-2">
        {shown.map((school) => (
          <span key={school.code} title={school.name} className="h-10 w-10 bg-white p-0.5 ring-2 ring-white/30">
            <SchoolLogo institution={school} className="h-full w-full text-[9px] tracking-tight" rounded="" />
          </span>
        ))}
        {extra > 0 && (
          <span className="h-10 w-10 bg-white/15 ring-2 ring-white/30 inline-flex items-center justify-center text-xs font-bold text-white">
            +{extra}
          </span>
        )}
      </div>
      <p className="text-xs text-white/70">
        <span className="font-extrabold text-white tabular-nums">{schools.length}</span> partner {schools.length === 1 ? 'school' : 'schools'}
      </p>
    </div>
  );
}

/** Context panel beside the sign-in form (desktop/tablet); follows the form's step. */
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
        <SchoolLogo institution={school} className="h-16 w-16 text-lg" rounded="" />
        <h2 className="mt-5 text-2xl font-extrabold leading-tight text-white">{school.name}</h2>
        <p className="mt-1 text-[13px] text-white/60">
          {schoolTypeName(school.type)}
          {school.city ? ` · ${school.city}` : ''}
        </p>
        <ul className="mt-7 divide-y divide-white/10 border-y border-white/10">
          <DetailRow icon={<IdCard className="w-4 h-4" />} label="ID" value={school.studentIdHint || labels.studentId} />
          <DetailRow icon={<KeyRound className="w-4 h-4" />} label="PIN" value="Your student PIN" />
        </ul>
      </>
    );
  } else if (mode === 'student') {
    badge = { icon: <GraduationCap className="w-3.5 h-3.5" />, text: 'Student portal' };
    body = (
      <>
        <h2 className="text-[2rem] font-extrabold leading-[1.1] tracking-[-0.03em] text-white">
          Practise like <span className="text-ur-primary-light">exam day.</span>
        </h2>
        <ul className="mt-7 divide-y divide-white/10 border-y border-white/10">
          <FeatureRow icon={<Timer className="w-4 h-4" />} title="Server-timed exams" />
          <FeatureRow icon={<CloudUpload className="w-4 h-4" />} title="Answers saved as you go" />
          <FeatureRow icon={<ListChecks className="w-4 h-4" />} title="Clear review after each attempt" />
        </ul>
        <div className="mt-7">
          <SchoolAvatars schools={props.schools} loading={props.loading} />
        </div>
      </>
    );
  } else if (step === 2) {
    badge = { icon: <Briefcase className="w-3.5 h-3.5" />, text: 'Staff console' };
    body = (
      <>
        <MailCheck className="w-10 h-10 text-ur-primary-light" strokeWidth={1.5} />
        <h2 className="mt-5 text-[2rem] font-extrabold leading-tight tracking-tight text-white">Check your email</h2>
        <p className="mt-3 text-sm text-white/65">The code works once and expires in a few minutes.</p>
      </>
    );
  } else {
    badge = { icon: <Briefcase className="w-3.5 h-3.5" />, text: 'Staff console' };
    body = (
      <>
        <h2 className="text-[2rem] font-extrabold leading-[1.1] tracking-[-0.03em] text-white">
          Run your school’s <span className="text-ur-primary-light">exams.</span>
        </h2>
        <ul className="mt-7 divide-y divide-white/10 border-y border-white/10">
          <FeatureRow icon={<Database className="w-4 h-4" />} title="Question bank and import" />
          <FeatureRow icon={<Activity className="w-4 h-4" />} title="Live integrity monitoring" />
          <FeatureRow icon={<BarChart3 className="w-4 h-4" />} title="Results and certificates" />
        </ul>
      </>
    );
  }

  return (
    <aside className="relative hidden md:flex flex-col overflow-hidden p-10 text-white bg-ur-navy-deep">
      <div aria-hidden="true" className="pointer-events-none absolute inset-0">
        <PhotoSlideshow />
        <div className="absolute inset-0 bg-ur-navy-deep/85" />
        <div className="absolute inset-x-0 top-0 h-1 transition-colors duration-700" style={{ backgroundColor: accent }} />
      </div>

      <span className="relative inline-flex w-fit items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.14em] text-white/70">
        {badge.icon}
        {badge.text}
      </span>

      <div key={`${mode}-${step}`} className="relative my-auto py-8 animate-[fadeIn_.35s_ease-out] motion-reduce:animate-none">
        {body}
      </div>

      <p className="relative flex items-center gap-2 text-[11px] text-white/55">
        <ShieldCheck className="w-3.5 h-3.5 text-ur-primary-light" />
        Encrypted · one session per account
      </p>
    </aside>
  );
}
/** Crossfading background photos with a slow zoom (static for reduced motion). */
export function PhotoSlideshow() {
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
