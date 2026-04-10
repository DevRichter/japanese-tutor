<script lang="ts">
  import type { SessionProgressMap } from '../session-progress';
  import { getLearningSkillDescription, getLearningSkillLabel, type LearningSkill } from '../tutor';

  export let selectedSkill: LearningSkill;
  export let sessionProgress: SessionProgressMap;
  export let onSelectSkill: (skill: LearningSkill) => void;

  const skills: LearningSkill[] = [
    'learnGermanPhrase',
    'learnJapanesePhrase',
    'learnVocabulary',
    'learnGapText',
  ];

  function accuracy(skill: LearningSkill): string {
    const progress = sessionProgress[skill];

    if (!progress.attempts) {
      return '0%';
    }

    return `${Math.round((progress.successes / progress.attempts) * 100)}%`;
  }
</script>

<section class="session-panel" aria-label="Lernsitzung waehlen">
  <div class="copy">
    <p class="eyebrow">Lernsitzungen</p>
    <h3>Trainingsmodus waehlen</h3>
  </div>

  <div class="grid">
    {#each skills as skill}
      <button
        class:selected={selectedSkill === skill}
        class="session-card"
        type="button"
        on:click={() => onSelectSkill(skill)}
      >
        <strong>{getLearningSkillLabel(skill)}</strong>
        <span>{getLearningSkillDescription(skill)}</span>
        <small>
          {sessionProgress[skill].attempts} Versuche · {accuracy(skill)} · Serie {sessionProgress[skill].currentStreak}
        </small>
      </button>
    {/each}
  </div>
</section>

<style>
  .session-panel {
    display: grid;
    gap: 0.85rem;
  }

  .copy {
    display: grid;
    gap: 0.25rem;
  }

  .eyebrow {
    margin: 0;
    text-transform: uppercase;
    letter-spacing: 0.16em;
    font-size: 0.74rem;
    color: #3c7168;
  }

  h3 {
    margin: 0;
    font-size: 1rem;
  }

  .grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr));
    gap: 0.75rem;
  }

  .session-card {
    display: grid;
    gap: 0.35rem;
    text-align: left;
    border-radius: 1rem;
    border: 1px solid rgba(24, 52, 45, 0.08);
    background: rgba(255, 255, 255, 0.55);
    color: #18342d;
  }

  .session-card.selected {
    background: #1f5d52;
    color: white;
  }

  .session-card span,
  .session-card small {
    line-height: 1.45;
  }

  .session-card small {
    opacity: 0.82;
  }
</style>
