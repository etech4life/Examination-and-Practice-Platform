import type { QuestionWithAnswer } from '@/types';

export const MOCK_MIFOTRA_QUESTIONS: Record<'en' | 'fr' | 'rw', QuestionWithAnswer[]> = {
  en: [
    // --- Part 1: Short Answer (General & Public-Service Knowledge) ---
    {
      id: 'mifo-en-1',
      number: 1,
      section: 'Part 1: Short Answer',
      text: 'According to Rwandan General Statutes of Public Service, what is the standard probationary period for a newly appointed civil servant?',
      marks: 1,
      options: [
        { id: 'opt-1-a', label: 'A', text: '3 months' },
        { id: 'opt-1-b', label: 'B', text: '6 months' },
        { id: 'opt-1-c', label: 'C', text: '12 months' },
        { id: 'opt-1-d', label: 'D', text: '18 months' },
      ],
      correctOptionId: 'opt-1-b',
      explanation: 'Under Law Nº 017/2020 governing the public service in Rwanda, the standard probation period for an appointed professional civil servant is six (6) months, renewable once upon justified evaluation.'
    },
    {
      id: 'mifo-en-2',
      number: 2,
      section: 'Part 1: Short Answer',
      text: 'Which pillar of Rwanda Vision 2050 specifically prioritizes high-quality livelihoods and modern living standards for all citizens?',
      marks: 1,
      options: [
        { id: 'opt-2-a', label: 'A', text: 'Human Capital Development' },
        { id: 'opt-2-b', label: 'B', text: 'Quality of Life' },
        { id: 'opt-2-c', label: 'C', text: 'Transformation for Prosperity' },
        { id: 'opt-2-d', label: 'D', text: 'Modern Infrastructure' },
      ],
      correctOptionId: 'opt-2-b',
      explanation: 'Pillar 1 of Vision 2050 focuses on "Quality of Life", ensuring universal health coverage, modern housing, social protection, and quality education.'
    },
    {
      id: 'mifo-en-3',
      number: 3,
      section: 'Part 1: Short Answer',
      text: 'What is the primary role of the e-Procurement System (Umucyo) used in Rwandan Public Administration?',
      marks: 1,
      options: [
        { id: 'opt-3-a', label: 'A', text: 'Managing civil servants monthly payroll' },
        { id: 'opt-3-b', label: 'B', text: 'Standardizing and digitizing public tender submission and contract award processes' },
        { id: 'opt-3-c', label: 'C', text: 'Auditing municipal revenue tax declarations' },
        { id: 'opt-3-d', label: 'D', text: 'Citizen identity verification and passport applications' },
      ],
      correctOptionId: 'opt-3-b',
      explanation: 'Umucyo (Rwanda Online E-Procurement System) was created to automate and make transparent all stages of public procurement including tender publication, bid submission, evaluation, and award.'
    },

    // --- Part 2: Analytical (Job-competence Reasoning) ---
    {
      id: 'mifo-en-4',
      number: 31,
      section: 'Part 2: Analytical',
      text: 'A public institution allocated a budget of 48,000,000 RWF for capacity building across 4 departments in the ratio 4 : 3 : 2 : 1. If the department with the largest allocation spent 85% of its funds while the rest was surrendered back to the treasury, how much money was returned to the treasury by that department?',
      marks: 3,
      options: [
        { id: 'opt-4-a', label: 'A', text: '2,880,000 RWF' },
        { id: 'opt-4-b', label: 'B', text: '3,200,000 RWF' },
        { id: 'opt-4-c', label: 'C', text: '16,320,000 RWF' },
        { id: 'opt-4-d', label: 'D', text: '7,200,000 RWF' },
      ],
      correctOptionId: 'opt-4-a',
      explanation: 'Total ratio parts = 4 + 3 + 2 + 1 = 10 parts. Largest share = 4/10 * 48,000,000 = 19,200,000 RWF. The unspent portion returned to the treasury is 15% (100% - 85%). Amount returned = 19,200,000 * 0.15 = 2,880,000 RWF.'
    },
    {
      id: 'mifo-en-5',
      number: 32,
      section: 'Part 2: Analytical',
      text: 'Analyze the following administrative conflict: An officer receives contradictory verbal instructions from their immediate supervisor and written directives from the Permanent Secretary regarding a procurement file. According to the administrative hierarchy code, what is the legally sound next step?',
      marks: 3,
      options: [
        { id: 'opt-5-a', label: 'A', text: 'Execute the immediate supervisor verbal order to maintain team harmony.' },
        { id: 'opt-5-b', label: 'B', text: 'Politely inform the immediate supervisor in writing of the Permanent Secretary directives and follow the higher written authority.' },
        { id: 'opt-5-c', label: 'C', text: 'Suspend the file indefinitely until both officials reach consensus.' },
        { id: 'opt-5-d', label: 'D', text: 'Submit a complaint directly to the Ombudsman without notifying either party.' },
      ],
      correctOptionId: 'opt-5-b',
      explanation: 'In administrative law, formal written directives from a superior authority (Permanent Secretary) supersede verbal directives. The subordinate must formally notify the immediate supervisor in writing while adhering to the lawful hierarchical written instruction.'
    },

    // --- Part 3: Descriptive / Case-Study Calculation ---
    {
      id: 'mifo-en-6',
      number: 41,
      section: 'Part 3: Descriptive',
      text: 'Case Study: The District of Rwamagana plans a community health post expansion. The estimated capital expenditure is 120,000,000 RWF. Expected annual operating costs are 14,000,000 RWF and expected annual direct community benefits/savings are valued at 34,000,000 RWF. Assuming a simple undiscounted payback model, calculate the payback period in years.',
      marks: 4,
      options: [
        { id: 'opt-6-a', label: 'A', text: '4.5 years' },
        { id: 'opt-6-b', label: 'B', text: '6.0 years' },
        { id: 'opt-6-c', label: 'C', text: '5.2 years' },
        { id: 'opt-6-d', label: 'D', text: '3.8 years' },
      ],
      correctOptionId: 'opt-6-b',
      explanation: 'Net annual cash inflow = Annual benefits (34,000,000) - Annual operating costs (14,000,000) = 20,000,000 RWF/year. Payback period = Initial investment / Net annual cash flow = 120,000,000 / 20,000,000 = 6.0 years.'
    }
  ],

  fr: [
    {
      id: 'mifo-fr-1',
      number: 1,
      section: 'Part 1: Réponses Courtes',
      text: 'Selon le Statut Général de la Fonction Publique Rwandaise, quelle est la durée légale de la période probatoire pour un agent public nouvellement recruté ?',
      marks: 1,
      options: [
        { id: 'opt-fr-1-a', label: 'A', text: '3 mois' },
        { id: 'opt-fr-1-b', label: 'B', text: '6 mois' },
        { id: 'opt-fr-1-c', label: 'C', text: '12 mois' },
        { id: 'opt-fr-1-d', label: 'D', text: '18 mois' },
      ],
      correctOptionId: 'opt-fr-1-b',
      explanation: 'Conformément à la Loi portant Statut Général de la Fonction Publique, la période d\'essai pour un agent public nommé est fixée à six (6) mois, renouvelable une seule fois sur base d\'une évaluation motivée.'
    },
    {
      id: 'mifo-fr-2',
      number: 2,
      section: 'Part 1: Réponses Courtes',
      text: 'Quel pilier de la Vision 2050 du Rwanda privilégie spécifiquement les moyens de subsistance de haute qualité et le niveau de vie moderne pour tous les citoyens ?',
      marks: 1,
      options: [
        { id: 'opt-fr-2-a', label: 'A', text: 'Développement du Capital Humain' },
        { id: 'opt-fr-2-b', label: 'B', text: 'Qualité de Vie' },
        { id: 'opt-fr-2-c', label: 'C', text: 'Transformation pour la Prospérité' },
        { id: 'opt-fr-2-d', label: 'D', text: 'Infrastructures Modernes' },
      ],
      correctOptionId: 'opt-fr-2-b',
      explanation: 'Le premier pilier de la Vision 2050 est axé sur la "Qualité de Vie", garantissant la couverture santé universelle, un habitat moderne et l\'accès à l\'éducation.'
    }
  ],

  rw: [
    {
      id: 'mifo-rw-1',
      number: 1,
      section: 'Igice cya 1: Ibibazo Bigufi',
      text: 'Dukurikije sitati rusange igenga umurimo wa Leta mu Rwanda, igihe cyo kugeragezwa ku mukozi mushya winjiye mu murimo wa Leta kingana gute?',
      marks: 1,
      options: [
        { id: 'opt-rw-1-a', label: 'A', text: 'Amezi atatu (3)' },
        { id: 'opt-rw-1-b', label: 'B', text: 'Amezi atandatu (6)' },
        { id: 'opt-rw-1-c', label: 'C', text: 'Umwaka umwe (12)' },
        { id: 'opt-rw-1-d', label: 'D', text: 'Amezi cumi n\'umunani (18)' },
      ],
      correctOptionId: 'opt-rw-1-b',
      explanation: 'Itegeko rigenga umurimo wa Leta riteganya ko igihe cy\'igeragezwa ry\'umukozi w\'umwuga ari amezi atandatu (6), bishobora kongerwa rimwe gusa bitewe n\'isuzumabumenyi.'
    },
    {
      id: 'mifo-rw-2',
      number: 2,
      section: 'Igice cya 1: Ibibazo Bigufi',
      text: 'Ni iyihe nkingi mu Cyerekezo 2050 (Vision 2050) yibanda ku iterambere ry\'imibereho myiza n\'ubuzima bugezweho ku banyarwanda bose?',
      marks: 1,
      options: [
        { id: 'opt-rw-2-a', label: 'A', text: 'Guteza imbere ubushobozi bw\'abaturage' },
        { id: 'opt-rw-2-b', label: 'B', text: 'Imibereho myiza n\'ubuzima buhebuje' },
        { id: 'opt-rw-2-c', label: 'C', text: 'Impinduka zigana ku bukungu n\'uburumbuke' },
        { id: 'opt-rw-2-d', label: 'D', text: 'Ibikorwa remezo bigezweho' },
      ],
      correctOptionId: 'opt-rw-2-b',
      explanation: 'Inkingi ya mbere y\'Icyerekezo 2050 yibanda ku "Mibereho myiza y\'abaturage" (Quality of Life), irimo ubuvuzi, amacumbi meza, n\'umutekano mu mibereho.'
    }
  ]
};
