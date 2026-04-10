import { isoToday, type LearningSkill } from './tutor';

const SESSION_PROGRESS_KEY = 'tutor-session-progress-v1';

export interface SessionProgress {
  skill: LearningSkill;
  attempts: number;
  successes: number;
  currentStreak: number;
  bestStreak: number;
  lastPracticedAt: string;
}

export type SessionProgressMap = Record<LearningSkill, SessionProgress>;

const SKILLS: LearningSkill[] = [
  'learnGermanPhrase',
  'learnJapanesePhrase',
  'learnVocabulary',
  'learnGapText',
];

export function createDefaultSessionProgress(): SessionProgressMap {
  return Object.fromEntries(
    SKILLS.map((skill) => [
      skill,
      {
        skill,
        attempts: 0,
        successes: 0,
        currentStreak: 0,
        bestStreak: 0,
        lastPracticedAt: '',
      },
    ]),
  ) as SessionProgressMap;
}

export function loadSessionProgress(): SessionProgressMap {
  const saved = localStorage.getItem(SESSION_PROGRESS_KEY);

  if (!saved) {
    return createDefaultSessionProgress();
  }

  try {
    const parsed = JSON.parse(saved) as Partial<SessionProgressMap>;
    const defaults = createDefaultSessionProgress();

    for (const skill of SKILLS) {
      const current = parsed[skill];

      if (current) {
        defaults[skill] = {
          skill,
          attempts: current.attempts ?? 0,
          successes: current.successes ?? 0,
          currentStreak: current.currentStreak ?? 0,
          bestStreak: current.bestStreak ?? 0,
          lastPracticedAt: current.lastPracticedAt ?? '',
        };
      }
    }

    return defaults;
  } catch {
    return createDefaultSessionProgress();
  }
}

export function persistSessionProgress(progress: SessionProgressMap) {
  localStorage.setItem(SESSION_PROGRESS_KEY, JSON.stringify(progress));
}

export function updateSessionProgress(
  progress: SessionProgressMap,
  skill: LearningSkill,
  success: boolean,
): SessionProgressMap {
  const current = progress[skill];
  const nextCurrentStreak = success ? current.currentStreak + 1 : 0;

  return {
    ...progress,
    [skill]: {
      ...current,
      attempts: current.attempts + 1,
      successes: current.successes + (success ? 1 : 0),
      currentStreak: nextCurrentStreak,
      bestStreak: Math.max(current.bestStreak, nextCurrentStreak),
      lastPracticedAt: isoToday(),
    },
  };
}
