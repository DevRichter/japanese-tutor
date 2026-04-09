<script lang="ts">
  import { onMount } from 'svelte';
  import nounsMarkdown from '../resources/nouns.md?raw';
  import verbsMarkdown from '../resources/verbs.md?raw';
  import particlesMarkdown from '../resources/particles.md?raw';
  import {
    applyReview,
    buildFeedback,
    buildQuestion,
    createIntro,
    evaluateAnswer,
    findEntry,
    parseVocabularyTable,
    pickNextPrompt,
    type Message,
    type StudyPrompt,
    type VocabularyEntry,
  } from './lib/tutor';

  const storageKey = 'japanese-tutor-progress-v1';
  const seededVocabulary = [
    ...parseVocabularyTable(nounsMarkdown, 'nouns'),
    ...parseVocabularyTable(verbsMarkdown, 'verbs'),
    ...parseVocabularyTable(particlesMarkdown, 'particles'),
  ];

  let entries: VocabularyEntry[] = [];
  let messages: Message[] = [];
  let currentPrompt: StudyPrompt | null = null;
  let inputText = '';
  let speechSupported = false;
  let isListening = false;
  let speechError = '';
  let speakTutor = false;
  let recognition: SpeechRecognition | null = null;

  $: dueCount = entries.filter((entry) => entry.nextReviewAt <= today()).length;
  $: totalCount = entries.length;
  $: currentEntry = currentPrompt ? findEntry(entries, currentPrompt.cardId) ?? null : null;

  onMount(() => {
    entries = loadProgress();
    speechSupported = Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);

    pushTutor(createIntro(entries));
    askNextQuestion();
  });

  function loadProgress(): VocabularyEntry[] {
    const saved = localStorage.getItem(storageKey);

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

  function persistProgress(nextEntries: VocabularyEntry[]) {
    localStorage.setItem(storageKey, JSON.stringify(nextEntries));
  }

  function today(): string {
    return new Date().toISOString().slice(0, 10);
  }

  function pushMessage(role: Message['role'], text: string) {
    messages = [
      ...messages,
      {
        id: `${role}-${crypto.randomUUID()}`,
        role,
        text,
      },
    ];
  }

  function pushTutor(text: string) {
    pushMessage('tutor', text);

    if (speakTutor && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      window.speechSynthesis.speak(new SpeechSynthesisUtterance(text));
    }
  }

  function askNextQuestion(previousCardId?: string) {
    currentPrompt = pickNextPrompt(entries, previousCardId);

    if (!currentPrompt) {
      pushTutor('Keine Lerninhalte geladen.');
      return;
    }

    const nextEntry = findEntry(entries, currentPrompt.cardId);

    if (!nextEntry) {
      return;
    }

    pushTutor(buildQuestion(nextEntry, currentPrompt));
  }

  function submitText() {
    const value = inputText.trim();

    if (!value || !currentPrompt) {
      return;
    }

    inputText = '';
    handleLearnerTurn(value);
  }

  function handleLearnerTurn(value: string) {
    if (!currentPrompt) {
      return;
    }

    pushMessage('user', value);

    const activeEntry = findEntry(entries, currentPrompt.cardId);

    if (!activeEntry) {
      return;
    }

    const lowered = value.trim().toLowerCase();
    const success =
      !["ich weiss es nicht", "ich weiß es nicht", "keine ahnung", "weiter", "skip", "pass"].includes(lowered) &&
      evaluateAnswer(value, activeEntry, currentPrompt);

    const updatedEntry = applyReview(activeEntry, success);
    entries = entries.map((entry) => (entry.id === updatedEntry.id ? updatedEntry : entry));
    persistProgress(entries);

    pushTutor(buildFeedback(updatedEntry, success));
    askNextQuestion(updatedEntry.id);
  }

  function markForgot() {
    if (!currentPrompt) {
      return;
    }

    handleLearnerTurn('Ich weiss es nicht');
  }

  function resetProgress() {
    entries = seededVocabulary;
    persistProgress(entries);
    messages = [];
    currentPrompt = null;
    pushTutor(createIntro(entries));
    askNextQuestion();
  }

  function toggleListening() {
    if (!speechSupported) {
      speechError = 'Spracheingabe ist auf diesem Geraet nicht verfuegbar.';
      return;
    }

    if (isListening) {
      recognition?.stop();
      return;
    }

    speechError = '';
    const SpeechRecognitionCtor = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!SpeechRecognitionCtor) {
      return;
    }

    recognition = new SpeechRecognitionCtor();
    recognition.lang = currentPrompt?.direction === 'jp-to-en' ? 'de-DE' : 'ja-JP';
    recognition.interimResults = false;
    recognition.continuous = false;
    recognition.onresult = (event) => {
      const transcript = event.results[0][0].transcript.trim();
      inputText = transcript;
      isListening = false;
      submitText();
    };
    recognition.onerror = (event) => {
      speechError = `Spracheingabe fehlgeschlagen: ${event.error}`;
      isListening = false;
    };
    recognition.onend = () => {
      isListening = false;
    };
    recognition.start();
    isListening = true;
  }
</script>

<svelte:head>
  <title>Japanisch-Tutor</title>
  <meta
    name="viewport"
    content="width=device-width, initial-scale=1, viewport-fit=cover"
  />
</svelte:head>

<main class="shell">
  <section class="chat panel">
    <div class="panel-header">
      <div>
        <p class="eyebrow">Japanisch-Tutor</p>
        <h2>Chat zum Satzlernen</h2>
        {#if currentEntry}
          <p class="subtle">
            Aktuell: {currentEntry.japanese} · naechste Wiederholung {currentEntry.nextReviewAt}
          </p>
        {/if}
      </div>

      <div class="header-actions">
        <div class="status-pill">{dueCount} faellig</div>
        <div class="status-pill">{totalCount} Eintraege</div>
        <label class="toggle">
          <input type="checkbox" bind:checked={speakTutor} />
          <span>Stimme</span>
        </label>
        <button class="secondary small" type="button" on:click={resetProgress}>Zuruecksetzen</button>
      </div>
    </div>

    <div class="messages">
      {#each messages as message}
        <article class:learner={message.role === 'user'} class="message">
          <p>{message.text}</p>
        </article>
      {/each}
    </div>

    <div class="composer">
      <textarea
        bind:value={inputText}
        rows="3"
        placeholder="Schreibe deine Antwort oder nutze das Mikrofon."
        on:keydown={(event) => {
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            submitText();
          }
        }}
      ></textarea>

      <div class="composer-actions">
        <button class="secondary" type="button" on:click={toggleListening}>
          {isListening ? 'Mikro stoppen' : 'Sprechen'}
        </button>
        <button class="secondary" type="button" on:click={markForgot}>Ich weiss es nicht</button>
        <button class="primary" type="button" on:click={submitText}>Senden</button>
      </div>

      {#if speechError}
        <p class="error">{speechError}</p>
      {/if}
    </div>
  </section>
</main>
