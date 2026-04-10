import {
  exportFileName,
  parseVocabularyTable,
  serializeVocabularyTable,
  titleForCategory,
  type Category,
  type VocabularyEntry,
} from './tutor';

export interface VocabularyDocument {
  category: Category;
  path: string;
  markdown: string;
}

const SYNC_CATEGORIES: Category[] = ['nouns', 'verbs', 'particles'];

export function exportVocabularyDocuments(entries: VocabularyEntry[]): VocabularyDocument[] {
  return SYNC_CATEGORIES.map((category) => ({
    category,
    path: `/${exportFileName(category)}`,
    markdown: serializeVocabularyTable(
      titleForCategory(category),
      entries.filter((entry) => entry.category === category),
    ),
  }));
}

export function importVocabularyDocument(category: Category, markdown: string): VocabularyEntry[] {
  const parsed = parseVocabularyTable(markdown, category);

  if (parsed.length === 0) {
    throw new Error(`Die importierte Datei fuer ${category} enthaelt keine Eintraege.`);
  }

  return parsed;
}

export function mergeCategoryEntries(
  entries: VocabularyEntry[],
  category: Category,
  importedEntries: VocabularyEntry[],
): VocabularyEntry[] {
  const remainingEntries = entries.filter((entry) => entry.category !== category);
  return [...remainingEntries, ...importedEntries];
}
