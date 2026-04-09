export interface SentenceCard {
  id: string;
  japanese: string;
  reading: string;
  romaji: string;
  german: string;
  literalGerman?: string;
  notes?: string;
  grammarTags: string[];
  vocabularyIds: string[];
  source?: string;
}

export interface SentenceProgress {
  cardId: string;
  lastStudiedAt: string;
  lastSuccessAt: string;
  lastFailureAt: string;
  rememberedLastTime: boolean | null;
  nextReviewAt: string;
  intervalDays: number;
  easeFactor: number;
  successStreak: number;
  lapseCount: number;
  reviewCount: number;
  listeningScore: number;
  readingScore: number;
  speakingScore: number;
  writingScore: number;
}

export interface WordProgress {
  wordId: string;
  lastStudiedAt: string;
  lastSuccessAt: string;
  lastFailureAt: string;
  rememberedLastTime: boolean | null;
  nextReviewAt: string;
  intervalDays: number;
  easeFactor: number;
  successStreak: number;
}

export interface LearnerState {
  sentences: SentenceCard[];
  sentenceProgress: Record<string, SentenceProgress>;
  wordProgress: Record<string, WordProgress>;
}
