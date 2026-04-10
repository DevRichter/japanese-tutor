export type Category = 'nouns' | 'verbs' | 'particles';
export type LearningSkill =
  | 'learnGermanPhrase'
  | 'learnJapanesePhrase'
  | 'learnVocabulary'
  | 'learnGapText';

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
  skill: LearningSkill;
  gapText?: string;
  gapTextHint?: string;
  sentencePrompt?: string;
  expectedSentence?: string;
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

export function pickNextPrompt(
  entries: VocabularyEntry[],
  skill: LearningSkill,
  previousCardId?: string,
): StudyPrompt | null {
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
  const direction = pickDirection(nextCard, skill);

  return {
    cardId: nextCard.id,
    direction,
    skill,
    ...(skill === 'learnGermanPhrase' || skill === 'learnJapanesePhrase'
      ? buildSentencePrompt(nextCard, skill)
      : {}),
    ...(skill === 'learnGapText' ? buildGapTextPrompt(nextCard) : {}),
  };
}

export function findEntry(entries: VocabularyEntry[], cardId: string): VocabularyEntry | undefined {
  return entries.find((entry) => entry.id === cardId);
}

export function createIntro(entries: VocabularyEntry[], skill: LearningSkill): string {
  const dueCount = entries.filter((entry) => entry.nextReviewAt <= isoToday()).length;
  const dueText =
    dueCount === 1 ? '1 Lerninhalt ist gerade faellig.' : `${dueCount} Lerninhalte sind gerade faellig.`;

  return [
    'Japanisch-Tutor bereit.',
    dueText,
    `Aktive Sitzung: ${getLearningSkillLabel(skill)}.`,
    'Antworte je nach Aufgabe auf Deutsch, Japanisch, in Kana oder in Romaji.',
  ].join(' ');
}

export function buildQuestion(entry: VocabularyEntry, prompt: StudyPrompt): string {
  if (prompt.skill === 'learnGapText') {
    return `Fuelle die Luecke: ${prompt.gapText} Hinweis: ${prompt.gapTextHint}`;
  }

  if (prompt.skill === 'learnGermanPhrase') {
    return `Uebersetze den ganzen Satz ins Deutsche: ${prompt.sentencePrompt}`;
  }

  if (prompt.skill === 'learnJapanesePhrase') {
    return `Bilde einen ganzen japanischen Satz: ${prompt.sentencePrompt} Hinweis: ${entry.notes}`;
  }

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

  if (prompt.skill === 'learnGermanPhrase' && prompt.expectedSentence) {
    return normalize(prompt.expectedSentence) === normalizedInput;
  }

  if (prompt.skill === 'learnJapanesePhrase' && prompt.expectedSentence) {
    const accepted = prompt.expectedSentence
      .split('|')
      .map((candidate) => normalize(candidate));

    return accepted.some((candidate) => candidate === normalizedInput);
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

export function getLearningSkillLabel(skill: LearningSkill): string {
  switch (skill) {
    case 'learnGermanPhrase':
      return 'learnGermanPhrase';
    case 'learnJapanesePhrase':
      return 'learnJapanesePhrase';
    case 'learnVocabulary':
      return 'learnVocabulary';
    case 'learnGapText':
      return 'learnGapText';
  }
}

export function getLearningSkillDescription(skill: LearningSkill): string {
  switch (skill) {
    case 'learnGermanPhrase':
      return 'Ganze japanische Saetze ins Deutsche';
    case 'learnJapanesePhrase':
      return 'Ganze Saetze mit Grammatik auf Japanisch';
    case 'learnVocabulary':
      return 'Gemischte Wiederholung in beide Richtungen';
    case 'learnGapText':
      return 'Lueckentext mit kurzem Kontext';
  }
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

function pickDirection(entry: VocabularyEntry, skill: LearningSkill): 'jp-to-en' | 'en-to-jp' {
  switch (skill) {
    case 'learnGermanPhrase':
      return 'jp-to-en';
    case 'learnJapanesePhrase':
      return 'en-to-jp';
    case 'learnGapText':
      return 'en-to-jp';
    case 'learnVocabulary':
      return entry.category === 'particles' ? 'en-to-jp' : entry.successStreak % 2 === 0 ? 'en-to-jp' : 'jp-to-en';
  }
}

function buildGapTextPrompt(entry: VocabularyEntry): Pick<StudyPrompt, 'gapText' | 'gapTextHint'> {
  switch (entry.category) {
    case 'nouns':
      return {
        gapText: `Kore wa ____ desu.`,
        gapTextHint: `Gesucht ist "${entry.english}". Lesung: ${entry.reading}.`,
      };
    case 'verbs':
      return {
        gapText: `Watashi wa mainichi Nihongo o ____.`,
        gapTextHint: `Gesucht ist das Verb "${entry.english}".`,
      };
    case 'particles':
      return buildParticleGapTextPrompt(entry);
  }
}

function buildParticleGapTextPrompt(entry: VocabularyEntry): Pick<StudyPrompt, 'gapText' | 'gapTextHint'> {
  const templates: Record<string, string> = {
    'particle-wa': `Watashi ____ gakusei desu.`,
    'particle-ga': `Neko ____ suki desu.`,
    'particle-wo': `Hon ____ yomimasu.`,
    'particle-ni': `Gakkou ____ ikimasu.`,
    'particle-de': `Toshokan ____ benkyou shimasu.`,
    'particle-mo': `Watashi ____ gakusei desu.`,
    'particle-ka': `Daijoubu desu ____`,
    'particle-no': `Watashi ____ hon desu.`,
    'word-kara': `Ame da ____ ikimasen.`,
    'word-demo': `Isogashii. ____ ikimasu.`,
  };

  return {
    gapText: templates[entry.id] ?? `____`,
    gapTextHint: `Gesucht ist "${entry.english}". ${entry.notes}`,
  };
}

function buildSentencePrompt(
  entry: VocabularyEntry,
  skill: LearningSkill,
): Pick<StudyPrompt, 'sentencePrompt' | 'expectedSentence'> {
  switch (entry.category) {
    case 'nouns':
      return skill === 'learnGermanPhrase'
        ? {
            sentencePrompt: `${entry.japanese} wa koko desu.`,
            expectedSentence: `${entry.english} ist hier.`,
          }
        : {
            sentencePrompt: `Sage auf Japanisch: "${entry.english} ist hier."`,
            expectedSentence: `${entry.japanese} wa koko desu.|${entry.reading} wa koko desu.|${entry.romaji} wa koko desu.`,
          };
    case 'verbs':
      return skill === 'learnGermanPhrase'
        ? {
            sentencePrompt: `Watashi wa mainichi ${entry.japanese}.`,
            expectedSentence: `Ich ${pickGermanVerbSentence(entry)} jeden Tag.`,
          }
        : {
            sentencePrompt: `Sage auf Japanisch: "Ich ${pickGermanVerbSentence(entry)} jeden Tag."`,
            expectedSentence: `Watashi wa mainichi ${entry.japanese}.|watashi wa mainichi ${entry.romaji}.`,
          };
    case 'particles':
      return skill === 'learnGermanPhrase'
        ? {
            sentencePrompt: buildParticleSentence(entry).japanese,
            expectedSentence: buildParticleSentence(entry).german,
          }
        : {
            sentencePrompt: `Sage auf Japanisch: "${buildParticleSentence(entry).german}"`,
            expectedSentence: buildParticleSentence(entry).japaneseRomaji,
          };
  }
}

function pickGermanVerbSentence(entry: VocabularyEntry): string {
  if (entry.english.includes(',')) {
    return entry.english.split(',')[0].trim();
  }

  if (entry.english.includes('/')) {
    return entry.english.split('/')[0].trim();
  }

  return entry.english.trim();
}

function buildParticleSentence(entry: VocabularyEntry): {
  japanese: string;
  japaneseRomaji: string;
  german: string;
} {
  const templates: Record<string, { japanese: string; japaneseRomaji: string; german: string }> = {
    'particle-wa': {
      japanese: 'Watashi wa gakusei desu.',
      japaneseRomaji: 'Watashi wa gakusei desu.|わたし は がくせい です。',
      german: 'Ich bin Schueler.',
    },
    'particle-ga': {
      japanese: 'Neko ga suki desu.',
      japaneseRomaji: 'Neko ga suki desu.|ねこ が すき です。',
      german: 'Ich mag Katzen.',
    },
    'particle-wo': {
      japanese: 'Hon wo yomimasu.',
      japaneseRomaji: 'Hon wo yomimasu.|ほん を よみます。',
      german: 'Ich lese ein Buch.',
    },
    'particle-ni': {
      japanese: 'Gakkou ni ikimasu.',
      japaneseRomaji: 'Gakkou ni ikimasu.|がっこう に いきます。',
      german: 'Ich gehe zur Schule.',
    },
    'particle-de': {
      japanese: 'Toshokan de benkyou shimasu.',
      japaneseRomaji: 'Toshokan de benkyou shimasu.|としょかん で べんきょう します。',
      german: 'Ich lerne in der Bibliothek.',
    },
    'particle-mo': {
      japanese: 'Watashi mo gakusei desu.',
      japaneseRomaji: 'Watashi mo gakusei desu.|わたし も がくせい です。',
      german: 'Ich bin auch Schueler.',
    },
    'particle-ka': {
      japanese: 'Daijoubu desu ka.',
      japaneseRomaji: 'Daijoubu desu ka.|だいじょうぶ です か。',
      german: 'Ist alles in Ordnung?',
    },
    'particle-no': {
      japanese: 'Watashi no hon desu.',
      japaneseRomaji: 'Watashi no hon desu.|わたし の ほん です。',
      german: 'Das ist mein Buch.',
    },
    'word-kara': {
      japanese: 'Ame da kara ikimasen.',
      japaneseRomaji: 'Ame da kara ikimasen.|あめ だ から いきません。',
      german: 'Ich gehe nicht, weil es regnet.',
    },
    'word-demo': {
      japanese: 'Isogashii. Demo ikimasu.',
      japaneseRomaji: 'Isogashii. Demo ikimasu.|いそがしい。 でも いきます。',
      german: 'Ich bin beschaeftigt. Aber ich gehe.',
    },
  };

  return templates[entry.id] ?? {
    japanese: `${entry.japanese} desu.`,
    japaneseRomaji: `${entry.romaji} desu.`,
    german: `${entry.english}.`,
  };
}
