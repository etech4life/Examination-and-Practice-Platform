// Public HTTPS address printed in QR codes and verification links. A printed
// certificate outlives the browser that made it, so it must never point at a
// developer's localhost: prefer the configured public URL, then the current
// site when it is public, then the production deployment.
const PRODUCTION_URL = (import.meta.env.VITE_PUBLIC_APP_URL as string | undefined) || 'https://isuzuma.onrender.com';

const isLocal = (url: string) => /^https?:\/\/(localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1\])(:\d+)?/i.test(url);

export function publicAppUrl(brandUrl?: string): string {
  const candidates = [brandUrl, typeof window !== 'undefined' ? window.location.origin : '', PRODUCTION_URL];
  const pick = candidates.find((url) => url && !isLocal(url)) || PRODUCTION_URL;
  return pick.replace(/\/+$/, '');
}

export function verificationUrl(code: string, brandUrl?: string): string {
  return `${publicAppUrl(brandUrl)}/verify/${encodeURIComponent(code)}`;
}
