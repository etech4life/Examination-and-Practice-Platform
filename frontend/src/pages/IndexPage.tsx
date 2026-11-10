import {
  LandingNavbar,
  HeroSection,
  HowItWorksSection,
  ReadinessPillarsSection,
  LandingFooter,
} from '@/components/landing';

export default function IndexPage() {
  return (
    <div className="min-h-screen bg-white text-black font-sans flex flex-col justify-between">
      <div>
        <LandingNavbar />
        <main>
          <HeroSection />
          <HowItWorksSection />
          <ReadinessPillarsSection />
        </main>
      </div>
      <LandingFooter />
    </div>
  );
}
