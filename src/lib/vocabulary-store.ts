import nounsMarkdown from '../../resources/nouns.md?raw';
import verbsMarkdown from '../../resources/verbs.md?raw';
import particlesMarkdown from '../../resources/particles.md?raw';
import { parseVocabularyTable, type VocabularyEntry } from './tutor';

const STORAGE_KEY = 'japanese-tutor-progress-v1';

export const seededVocabulary: VocabularyEntry[] = [
  ...parseVocabularyTable(nounsMarkdown, 'nouns'),
  ...parseVocabularyTable(verbsMarkdown, 'verbs'),
  ...parseVocabularyTable(particlesMarkdown, 'particles'),
];

export function loadProgress(): VocabularyEntry[] {
  const saved = localStorage.getItem(STORAGE_KEY);

  if (!saved) {
    return seededVocabulary;
  }

  try {
    const parsed = JSON.parse(saved) as VocabularyEntry[];

    if (!Array.isArray(parsed) || parsed.length === 0) {
      return seededVocabulary;
    }

    return parsed;
  } catch {
    return seededVocabulary;
  }
}

export function persistProgress(nextEntries: VocabularyEntry[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(nextEntries));
}
