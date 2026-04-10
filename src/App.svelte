<script lang="ts">
  import { onMount } from 'svelte';
  import ChatComposer from './lib/components/ChatComposer.svelte';
  import ChatHeader from './lib/components/ChatHeader.svelte';
  import DropboxSyncPanel from './lib/components/DropboxSyncPanel.svelte';
  import MessageList from './lib/components/MessageList.svelte';
  import SessionSelector from './lib/components/SessionSelector.svelte';
  import {
    clearDropboxSession,
    downloadMarkdownFile,
    finishDropboxAuthFromUrl,
    getDropboxSession,
    isDropboxConfigured,
    startDropboxAuth,
    uploadMarkdownFile,
    type DropboxSession,
  } from './lib/dropbox';
  import {
    exportVocabularyDocuments,
    importVocabularyDocument,
    mergeCategoryEntries,
  } from './lib/nouns-sync';
  import {
    createDefaultSessionProgress,
    loadSessionProgress,
    persistSessionProgress,
    updateSessionProgress,
    type SessionProgressMap,
  } from './lib/session-progress';
  import {
    applyReview,
    buildFeedback,
    buildQuestion,
    createIntro,
    evaluateAnswer,
    findEntry,
    getLearningSkillLabel,
    pickNextPrompt,
    type LearningSkill,
    type Message,
    type StudyPrompt,
    type VocabularyEntry,
  } from './lib/tutor';
  import { loadProgress, persistProgress, seededVocabulary } from './lib/vocabulary-store';

  const SKIP_ANSWERS = ['ich weiss es nicht', 'ich weiß es nicht', 'keine ahnung', 'weiter', 'skip', 'pass'];
  const DROPBOX_AUTOSYNC_KEY = 'dropbox-auto-sync-v1';
  const DROPBOX_LAST_SYNC_KEY = 'dropbox-last-sync-v1';

  let entries: VocabularyEntry[] = [];
  let messages: Message[] = [];
  let currentPrompt: StudyPrompt | null = null;
  let inputText = '';
  let speechSupported = false;
  let isListening = false;
  let speechError = '';
  let speakTutor = false;
  let recognition: SpeechRecognition | null = null;
  let dropboxConfigured = false;
  let dropboxSession: DropboxSession | null = null;
  let dropboxBusy = false;
  let dropboxStatus = '';
  let dropboxError = '';
  let dropboxAutoSync = false;
  let lastSyncedAt = '';
  let selectedSkill: LearningSkill = 'learnVocabulary';
  let sessionProgress: SessionProgressMap = createDefaultSessionProgress();

  $: dueCount = entries.filter((entry) => entry.nextReviewAt <= today()).length;
  $: totalCount = entries.length;
  $: currentEntry = currentPrompt ? findEntry(entries, currentPrompt.cardId) ?? null : null;
  $: dropboxConnected = Boolean(dropboxSession);

  onMount(async () => {
    entries = loadProgress();
    speechSupported = Boolean(window.SpeechRecognition || window.webkitSpeechRecognition);
    dropboxConfigured = isDropboxConfigured();
    dropboxSession = getDropboxSession();
    dropboxAutoSync = localStorage.getItem(DROPBOX_AUTOSYNC_KEY) === 'true';
    lastSyncedAt = localStorage.getItem(DROPBOX_LAST_SYNC_KEY) ?? '';
    sessionProgress = loadSessionProgress();
    await restoreDropboxConnection();

    pushTutor(createIntro(entries, selectedSkill));
    askNextQuestion();
  });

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
    currentPrompt = pickNextPrompt(entries, selectedSkill, previousCardId);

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
    const success = !SKIP_ANSWERS.includes(lowered) && evaluateAnswer(value, activeEntry, currentPrompt);

    const updatedEntry = applyReview(activeEntry, success);
    const nextEntries = entries.map((entry) => (entry.id === updatedEntry.id ? updatedEntry : entry));
    persistEntries(nextEntries, true);
    updateSelectedSessionProgress(success);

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
    persistEntries(seededVocabulary, true);
    sessionProgress = createDefaultSessionProgress();
    persistSessionProgress(sessionProgress);
    messages = [];
    currentPrompt = null;
    pushTutor(createIntro(entries, selectedSkill));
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

  async function restoreDropboxConnection() {
    if (!dropboxConfigured) {
      return;
    }

    const result = await finishDropboxAuthFromUrl();

    if (result.status === 'connected') {
      dropboxSession = getDropboxSession();
      dropboxStatus = result.message ?? '';
      dropboxError = '';
      return;
    }

    if (result.status === 'error') {
      dropboxSession = null;
      dropboxStatus = '';
      dropboxError = result.message ?? 'Dropbox-Anmeldung fehlgeschlagen.';
    }
  }

  async function connectDropbox() {
    dropboxError = '';
    dropboxStatus = '';

    try {
      await startDropboxAuth();
    } catch (error) {
      dropboxError = error instanceof Error ? error.message : 'Dropbox-Verbindung fehlgeschlagen.';
    }
  }

  function disconnectDropbox() {
    clearDropboxSession();
    dropboxSession = null;
    dropboxStatus = 'Dropbox getrennt.';
    dropboxError = '';
  }

  async function uploadAllVocabulary() {
    if (!dropboxSession) {
      dropboxError = 'Bitte zuerst Dropbox verbinden.';
      return;
    }

    dropboxBusy = true;
    dropboxError = '';
    dropboxStatus = '';

    try {
      await syncAllToDropbox();
      dropboxStatus = 'Alle Vokabeldateien wurden nach Dropbox hochgeladen.';
    } catch (error) {
      handleDropboxError(error);
    } finally {
      dropboxBusy = false;
    }
  }

  async function downloadAllVocabulary() {
    if (!dropboxSession) {
      dropboxError = 'Bitte zuerst Dropbox verbinden.';
      return;
    }

    dropboxBusy = true;
    dropboxError = '';
    dropboxStatus = '';

    try {
      let nextEntries = entries;
      const documents = exportVocabularyDocuments(entries);

      for (const document of documents) {
        const markdown = await downloadMarkdownFile(dropboxSession, document.path);
        const importedEntries = importVocabularyDocument(document.category, markdown);
        nextEntries = mergeCategoryEntries(nextEntries, document.category, importedEntries);
      }

      persistEntries(nextEntries, false);
      currentPrompt = null;
      askNextQuestion();
      updateLastSyncedAt();
      dropboxStatus = 'Alle Vokabeldateien wurden aus Dropbox geladen.';
    } catch (error) {
      handleDropboxError(error);
    } finally {
      dropboxBusy = false;
    }
  }

  function toggleDropboxAutoSync() {
    dropboxAutoSync = !dropboxAutoSync;
    localStorage.setItem(DROPBOX_AUTOSYNC_KEY, String(dropboxAutoSync));
    dropboxStatus = dropboxAutoSync ? 'Auto-Sync aktiviert.' : 'Auto-Sync deaktiviert.';
    dropboxError = '';
  }

  function handleDropboxError(error: unknown) {
    const message = error instanceof Error ? error.message : 'Dropbox-Synchronisierung fehlgeschlagen.';
    dropboxError = message;
    dropboxStatus = '';

    if (message.includes('abgelaufen')) {
      dropboxSession = null;
    }
  }

  function persistEntries(nextEntries: VocabularyEntry[], autoSync: boolean) {
    entries = nextEntries;
    persistProgress(entries);

    if (autoSync) {
      void queueAutoSync();
    }
  }

  async function queueAutoSync() {
    if (!dropboxConfigured || !dropboxAutoSync || !dropboxSession || dropboxBusy) {
      return;
    }

    dropboxBusy = true;
    dropboxError = '';

    try {
      await syncAllToDropbox();
      dropboxStatus = 'Aenderungen wurden automatisch mit Dropbox synchronisiert.';
    } catch (error) {
      handleDropboxError(error);
    } finally {
      dropboxBusy = false;
    }
  }

  async function syncAllToDropbox() {
    if (!dropboxSession) {
      throw new Error('Bitte zuerst Dropbox verbinden.');
    }

    const documents = exportVocabularyDocuments(entries);

    for (const document of documents) {
      await uploadMarkdownFile(dropboxSession, document.path, document.markdown);
    }

    updateLastSyncedAt();
  }

  function updateLastSyncedAt() {
    lastSyncedAt = new Date().toLocaleString('de-DE');
    localStorage.setItem(DROPBOX_LAST_SYNC_KEY, lastSyncedAt);
  }

  function selectSkill(skill: LearningSkill) {
    if (selectedSkill === skill) {
      return;
    }

    selectedSkill = skill;
    messages = [];
    inputText = '';
    currentPrompt = null;
    pushTutor(createIntro(entries, selectedSkill));
    askNextQuestion();
  }

  function updateSelectedSessionProgress(success: boolean) {
    sessionProgress = updateSessionProgress(sessionProgress, selectedSkill, success);
    persistSessionProgress(sessionProgress);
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
    <ChatHeader
      currentEntry={currentEntry}
      dueCount={dueCount}
      totalCount={totalCount}
      bind:speakTutor
      onReset={resetProgress}
    />

    <SessionSelector
      {selectedSkill}
      {sessionProgress}
      onSelectSkill={selectSkill}
    />

    <DropboxSyncPanel
      configured={dropboxConfigured}
      connected={dropboxConnected}
      busy={dropboxBusy}
      autoSyncEnabled={dropboxAutoSync}
      status={dropboxStatus}
      error={dropboxError}
      {lastSyncedAt}
      onConnect={connectDropbox}
      onDisconnect={disconnectDropbox}
      onUploadAll={uploadAllVocabulary}
      onDownloadAll={downloadAllVocabulary}
      onToggleAutoSync={toggleDropboxAutoSync}
    />

    <MessageList {messages} />

    <ChatComposer
      bind:value={inputText}
      {isListening}
      {speechError}
      onSubmit={submitText}
      onForgot={markForgot}
      onToggleListening={toggleListening}
    />
  </section>
</main>
