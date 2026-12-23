// Shared values for the sign-in forms (kept out of component files for fast refresh).

export const SLIDE_MS = 300;
export const STAFF_ACCENT = '#142851';

export const inputBase =
  'ur-input w-full py-3 rounded-xl border bg-white focus:outline-none focus:ring-2 text-base sm:text-sm text-black placeholder:text-sm placeholder:text-slate-400 transition-all disabled:bg-slate-50 disabled:text-black/50';

export const inputState = (hasError: boolean) =>
  hasError
    ? 'border-red-500 focus:border-red-500 focus:ring-red-500/15'
    : 'border-slate-300 hover:border-slate-400 focus:border-ur-primary focus:ring-ur-primary/15';
