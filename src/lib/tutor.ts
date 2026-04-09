export type Category = 'nouns' | 'verbs' | 'particles';

export type Role = 'tutor' | 'user';

export interface Message {
  id: string;
  role: Role;
  text: string;
}

export interface VocabularyEntry {
  id: string;
  category: Category;
  japanese: string;
  reading: string;
  romaji: string;
  english: string;
  notes: string;
  lastLearnedAt: string;
  rememberedLastTime: boolean | null;
  lastSuccessAt: string;
  lastFailureAt: string;
  nextReviewAt: string;
  intervalDays: number;
  easeFactor: number;
  successStreak: number;
}

export interface StudyPrompt {
  cardId: string;
  direction: 'jp-to-en' | 'en-to-jp';
}

const TABLE_HEADER =
  '| id | japanese | reading | romaji | english | notes | last_learned_at | remembered_last_time | last_success_at | last_failure_at | next_review_at | interval_days | ease_factor | success_streak |';

const TABLE_SEPARATOR =
  '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |';

export function parseVocabularyTable(markdown: string, category: Category): VocabularyEntry[] {
  const tableLines = markdown
    .split('\n')
    .map((line) => line.trim())
    .filter((line) => line.startsWith('|'));

  return tableLines.slice(2).map((line) => {
    const cells = line
      .split('|')
      .slice(1, -1)
      .map((cell) => cell.trim());

    return {
      id: cells[0],
      category,
      japanese: cells[1],
      reading: cells[2],
      romaji: cells[3],
      english: cells[4],
      notes: cells[5],
      lastLearnedAt: cells[6],
      rememberedLastTime:
        cells[7] === 'true' ? true : cells[7] === 'false' ? false : null,
      lastSuccessAt: cells[8],
      lastFailureAt: cells[9],
      nextReviewAt: cells[10],
      intervalDays: Number(cells[11] || 0),
      easeFactor: Number(cells[12] || 2.5),
      successStreak: Number(cells[13] || 0),
    };
  });
}

export function serializeVocabularyTable(title: string, entries: VocabularyEntry[]): string {
  const lines = entries.map((entry) =>
    [
      entry.id,
      entry.japanese,
      entry.reading,
      entry.romaji,
      entry.english,
      entry.notes,
      entry.lastLearnedAt,
      stringifyRemembered(entry.rememberedLastTime),
      entry.lastSuccessAt,
      entry.lastFailureAt,
      entry.nextReviewAt,
      String(entry.intervalDays),
      String(entry.easeFactor),
      String(entry.successStreak),
    ].join(' | '),
  );

  return [`# ${title}`, '', TABLE_HEADER, TABLE_SEPARATOR, ...lines.map((line) => `| ${line} |`)].join(
    '\n',
  );
}

function stringifyRemembered(value: boolean | null): string {
  if (value === true) {
    return 'true';
  }

  if (value === false) {
    return 'false';
  }

  return '';
}

export function pickNextPrompt(entries: VocabularyEntry[], previousCardId?: string): StudyPrompt | null {
  if (!entries.length) {
    return null;
  }

  const today = isoToday();
  const sorted = [...entries].sort((a, b) => {
    const aDue = a.nextReviewAt <= today ? 0 : 1;
    const bDue = b.nextReviewAt <= today ? 0 : 1;

    if (aDue !== bDue) {
      return aDue - bDue;
    }

    if (a.nextReviewAt !== b.nextReviewAt) {
      return a.nextReviewAt.localeCompare(b.nextReviewAt);
    }

    return a.successStreak - b.successStreak;
  });

  const nextCard = sorted.find((entry) => entry.id !== previousCardId) ?? sorted[0];
  const direction = nextCard.category === 'particles' ? 'en-to-jp' : nextCard.successStreak % 2 === 0 ? 'en-to-jp' : 'jp-to-en';

  return {
    cardId: nextCard.id,
    direction,
  };
}

export function findEntry(entries: VocabularyEntry[], cardId: string): VocabularyEntry | undefined {
  return entries.find((entry) => entry.id === cardId);
}

export function createIntro(entries: VocabularyEntry[]): string {
  const dueCount = entries.filter((entry) => entry.nextReviewAt <= isoToday()).length;
  const dueText =
    dueCount === 1 ? '1 Lerninhalt ist gerade faellig.' : `${dueCount} Lerninhalte sind gerade faellig.`;

  return [
    'Japanisch-Tutor bereit.',
    dueText,
    'Antworte je nach Aufgabe auf Deutsch, Japanisch, in Kana oder in Romaji.',
  ].join(' ');
}

export function buildQuestion(entry: VocabularyEntry, prompt: StudyPrompt): string {
  const base =
    prompt.direction === 'en-to-jp'
      ? `Wie sagt man "${entry.english}" auf Japanisch?`
      : `Was bedeutet ${entry.japanese} (${entry.romaji}) auf Deutsch?`;

  const hint =
    entry.category === 'particles'
      ? ` Hinweis: ${entry.notes}`
      : ` Lesung: ${entry.reading}.`;

  return `${base}${hint}`;
}

export function evaluateAnswer(
  input: string,
  entry: VocabularyEntry,
  prompt: StudyPrompt,
): boolean {
  const normalizedInput = normalize(input);

  if (!normalizedInput) {
    return false;
  }

  if (prompt.direction === 'jp-to-en') {
    const accepted = entry.english
      .split(',')
      .flatMap((item) => item.split('/'))
      .map((item) => normalize(item));

    return accepted.some((candidate) => candidate === normalizedInput);
  }

  const accepted = [entry.japanese, entry.reading, entry.romaji].map((item) => normalize(item));
  return accepted.some((candidate) => candidate === normalizedInput);
}

export function applyReview(entry: VocabularyEntry, success: boolean, today = isoToday()): VocabularyEntry {
  const nextEase = Number(
    Math.max(1.3, Math.min(3, entry.easeFactor + (success ? 0.15 : -0.2))).toFixed(2),
  );

  const nextStreak = success ? entry.successStreak + 1 : 0;
  const nextInterval = success
    ? entry.successStreak === 0
      ? 1
      : entry.successStreak === 1
        ? 3
        : Math.max(4, Math.round(Math.max(1, entry.intervalDays) * nextEase))
    : 0;

  return {
    ...entry,
    lastLearnedAt: today,
    rememberedLastTime: success,
    lastSuccessAt: success ? today : entry.lastSuccessAt,
    lastFailureAt: success ? entry.lastFailureAt : today,
    nextReviewAt: addDays(today, nextInterval),
    intervalDays: nextInterval,
    easeFactor: nextEase,
    successStreak: nextStreak,
  };
}

export function buildFeedback(entry: VocabularyEntry, success: boolean): string {
  const correction = `${entry.japanese} (${entry.reading}, ${entry.romaji}) bedeutet "${entry.english}".`;

  if (success) {
    return `Richtig. ${correction} Die naechste Wiederholung ist am ${entry.nextReviewAt}.`;
  }

  return `Noch nicht ganz. ${correction} ${entry.notes} Ich ziehe es vor, damit du es am ${entry.nextReviewAt} wieder siehst.`;
}

export function exportFileName(category: Category): string {
  return `${category}.md`;
}

export function titleForCategory(category: Category): string {
  switch (category) {
    case 'nouns':
      return 'Nomen';
    case 'verbs':
      return 'Verben';
    case 'particles':
      return 'Partikeln Und Funktionswoerter';
  }
}

export function normalize(value: string): string {
  return value.trim().toLowerCase().replace(/[.?!"',]/g, '').replace(/\s+/g, ' ');
}

export function isoToday(): string {
  return new Date().toISOString().slice(0, 10);
}

function addDays(date: string, days: number): string {
  const value = new Date(`${date}T00:00:00`);
  value.setDate(value.getDate() + days);
  return value.toISOString().slice(0, 10);
}
