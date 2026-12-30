import type { SkillIconName, SocialIconName } from '../modules/techIcons';

export interface SocialLink {
  label: string;
  href: string;
  icon: SocialIconName;
}

export interface ProjectItem {
  id: string;
  title: string;
  badge: {
    label: string;
    variant: 'live' | 'metric' | 'study';
  };
  description: string;
  image: {
    src: string;
    alt: string;
  };
  tech: readonly string[];
  githubUrl: string;
  liveUrl?: string;
}

export interface TimelineEntry {
  period: string;
  role: string;
  organization: string;
  logo?: {
    src: string;
    alt: string;
  };
  details: readonly string[];
}

export interface SkillCategory {
  title: string;
  icon: SkillIconName;
  items: readonly string[];
}

export const PROFILE = {
  name: 'Kritika Venigalla',
  subtitle: 'Second-year B.Tech in AI & Data Science · Mumbai, India',
  aboutLine: 'somewhere between curiosity and code',
  socials: [
    {
      label: 'GitHub',
      href: 'https://github.com/Mskritika20',
      icon: 'github',
    },
    {
      label: 'LinkedIn',
      href: 'https://www.linkedin.com/in/kritika-venigalla-62a491422/',
      icon: 'linkedin',
    },
    {
      label: 'X',
      href: 'https://x.com/Mskritika20',
      icon: 'x',
    },
  ] satisfies readonly SocialLink[],
  email: 'kritikavenigalla@gmail.com',
} as const;

export const PROJECTS: readonly ProjectItem[] = [
  {
    id: 'rereads',
    title: 'ReReads',
    badge: { label: 'Live', variant: 'live' },
    description:
      'Second-hand book marketplace for discovering, buying, selling, and valuing pre-owned books.',
    image: {
      src: '/projects/rereads.webp',
      alt: 'Screenshot of the deployed ReReads book marketplace homepage',
    },
    tech: ['Next.js', 'TypeScript', 'Tailwind CSS', 'Vercel'],
    githubUrl: 'https://github.com/Mskritika20/ReReads',
    liveUrl: 'https://re-reads.vercel.app/',
  },
  {
    id: 'email-spam-detection',
    title: 'Email Spam Detection',
    badge: { label: '97.8% acc', variant: 'metric' },
    description:
      'Binary ham/spam NLP classifier comparing NB, Logistic Regression, and Linear SVC with a TF-IDF + FastAPI backend.',
    image: {
      src: '/projects/email-spam-repo.webp',
      alt: 'Screenshot of the Email Spam Detection GitHub repository by Mskritika20',
    },
    tech: ['Python', 'scikit-learn', 'FastAPI', 'Pytest'],
    githubUrl: 'https://github.com/Mskritika20/email-spam-detection',
  },
  {
    id: 'wispr-flow-study',
    title: 'Wispr Flow — Frontend Study',
    badge: { label: 'UI study', variant: 'study' },
    description:
      'Frontend recreation exploring typography, responsive layout, and smooth scrolling (no transcription engine).',
    image: {
      src: '/projects/wispr-flow.webp',
      alt: 'Screenshot of Kritika Venigalla Wispr Flow frontend study implementation',
    },
    tech: ['Next.js', 'TypeScript', 'GSAP', 'Lenis'],
    githubUrl: 'https://github.com/Mskritika20/Whisper-flow-clone',
  },
];

export const EXPERIENCE: readonly TimelineEntry[] = [
  {
    period: 'Jul – Sep 2026',
    role: 'Intern — AI-assisted Web Design & Automation',
    organization: 'iLoopWorld · Mumbai',
    logo: {
      src: '/logos/iloopworld.webp',
      alt: 'iLoopWorld logo',
    },
    details: [
      'Developed and refined ReReads layouts, typography, and navigation through iterative prototyping; published on Vercel via Git & GitHub.',
      'Built Make.com workflows connecting Google Sheets, automated email, and Apify dataset outputs; explored an n8n support chatbot.',
    ],
  },
];

export const HACKATHONS: readonly TimelineEntry[] = [
  {
    period: 'Sep 2026',
    role: 'Smart India Hackathon (SIH) — Winner',
    organization: 'Team Kern · Problem Statement SIH26117',
    details: [
      'Contributed research for 4CE (ACE), a sovereign on-premise AI workbench for confidential industrial work.',
    ],
  },
];

export const SKILL_CATEGORIES: readonly SkillCategory[] = [
  {
    title: 'Languages & Web',
    icon: 'code',
    items: [
      'Python',
      'TypeScript',
      'JavaScript',
      'Next.js',
      'React',
      'HTML',
      'CSS',
      'Tailwind CSS',
    ],
  },
  {
    title: 'ML & Data Science',
    icon: 'cpu',
    items: ['NumPy', 'Pandas', 'scikit-learn', 'Matplotlib', 'Jupyter', 'Google Colab', 'Pydantic'],
  },
  {
    title: 'Backend & Tooling',
    icon: 'server',
    items: ['FastAPI', 'Pytest', 'Vite', 'Git', 'GitHub', 'VS Code', 'Vercel'],
  },
  {
    title: 'Automation',
    icon: 'sparkles',
    items: ['n8n', 'Make.com', 'Apify'],
  },
];
