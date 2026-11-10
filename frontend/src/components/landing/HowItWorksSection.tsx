import { Link } from 'react-router-dom';

interface StepItem {
  step: string;
  title: string;
  description: string;
  details: string[];
}

// Three preparation steps for students
const STEPS: StepItem[] = [
  {
    step: '01',
    title: 'Choose Your College & Course',
    description:
      'Pick your UR college, department, and course module. Find real past exam papers from 2018 to 2025 that match your course outline.',
    details: [
      'Real past exam papers from previous years',
      'Organized by semester and course code',
      'Updated regularly for all departments',
    ],
  },
  {
    step: '02',
    title: 'Practice with a Real Exam Timer',
    description:
      'Take exams with a live countdown clock and a simple question screen, just like in the real University of Rwanda computer exam hall.',
    details: [
      'Live countdown clock to track your remaining time',
      'Your answers save automatically if your internet cuts',
      'Clean screen with zero distractions',
    ],
  },
  {
    step: '03',
    title: 'See Your Score & Clear Answers',
    description:
      'Submit your practice exam to see your score immediately, along with simple step-by-step explanations for each question.',
    details: [
      'Instant score as soon as you submit',
      'Step-by-step explanations for every question',
      'See which topics you need to review more',
    ],
  },
];

export default function HowItWorksSection() {
  return (
    <section className="py-10 sm:py-12 lg:py-14 bg-white text-black border-t border-slate-100">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Section title and description */}
        <div className="text-center max-w-3xl mx-auto space-y-2.5">
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-extrabold text-black tracking-tight">
            How It Works
          </h2>
          <p className="text-xs sm:text-sm md:text-base text-black font-normal leading-relaxed">
            Three simple steps to practice and prepare for your University of Rwanda exams.
          </p>
        </div>

        {/* Three borderless step cards with circular number badges */}
        <div className="mt-6 sm:mt-7 grid grid-cols-1 md:grid-cols-3 gap-4 lg:gap-5">
          {STEPS.map((item) => (
            <div
              key={item.step}
              className="bg-slate-50 p-6 sm:p-7 flex flex-col justify-between"
            >
              <div className="space-y-4">
                {/* Step number badge: clean circle with standard sans font */}
                <div className="flex items-center justify-between">
                  <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-[#004D70] text-white font-sans font-bold text-sm">
                    {item.step}
                  </span>
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#00618B]">
                    Step {item.step}
                  </span>
                </div>

                <h3 className="text-base sm:text-lg font-bold text-black leading-snug">
                  {item.title}
                </h3>

                <p className="text-xs sm:text-sm text-black font-normal leading-relaxed">
                  {item.description}
                </p>

                {/* Key feature list (borderless) */}
                <ul className="space-y-2 pt-1">
                  {item.details.map((detail) => (
                    <li
                      key={detail}
                      className="flex items-start gap-2 text-xs text-black font-medium"
                    >
                      <span className="text-[#00618B] font-bold select-none shrink-0">-</span>
                      <span>{detail}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          ))}
        </div>

        {/* Call to action button */}
        <div className="mt-6 sm:mt-8 text-center">
          <Link
            to="/register"
            className="inline-flex items-center justify-center px-7 py-3 rounded-full bg-[#00618B] hover:bg-[#004D70] text-white font-bold text-xs sm:text-sm shadow-md transition-colors"
          >
            Start Practicing Today
          </Link>
        </div>
      </div>
    </section>
  );
}
