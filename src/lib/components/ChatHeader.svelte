<script lang="ts">
  import type { VocabularyEntry } from '../tutor';

  export let currentEntry: VocabularyEntry | null = null;
  export let dueCount = 0;
  export let totalCount = 0;
  export let speakTutor = false;
  export let onReset: () => void;
</script>

<div class="panel-header">
  <div>
    <p class="eyebrow">Japanisch-Tutor</p>
    <h2>Chat zum Satzlernen</h2>
    {#if currentEntry}
      <p class="subtle">
        Aktuell: {currentEntry.japanese} - naechste Wiederholung {currentEntry.nextReviewAt}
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
    <button class="secondary small" type="button" on:click={onReset}>Zuruecksetzen</button>
  </div>
</div>

<style>
  .eyebrow {
    margin: 0 0 0.45rem;
    text-transform: uppercase;
    letter-spacing: 0.16em;
    font-size: 0.74rem;
    color: #3c7168;
  }

  .panel-header {
    display: flex;
    justify-content: space-between;
    align-items: flex-start;
    gap: 1rem;
  }

  h2 {
    margin: 0;
    font-size: clamp(1.45rem, 4vw, 2rem);
  }

  .subtle {
    margin: 0.3rem 0 0;
    color: rgba(24, 52, 45, 0.68);
    line-height: 1.45;
  }

  .toggle,
  .header-actions {
    display: inline-flex;
    align-items: center;
    gap: 0.6rem;
    flex-wrap: wrap;
  }

  .header-actions {
    justify-content: flex-end;
  }

  .status-pill {
    padding: 0.5rem 0.75rem;
    border-radius: 999px;
    background: rgba(31, 93, 82, 0.1);
    color: #19493f;
    font-weight: 600;
  }

  button.secondary {
    background: rgba(31, 93, 82, 0.1);
    color: #19493f;
  }

  button.small {
    padding: 0.55rem 0.8rem;
  }

  @media (max-width: 720px) {
    .panel-header {
      flex-direction: column;
    }

    .header-actions {
      justify-content: flex-start;
    }
  }
</style>
