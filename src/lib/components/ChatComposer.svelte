<script lang="ts">
  export let value = '';
  export let isListening = false;
  export let speechError = '';
  export let onSubmit: () => void;
  export let onForgot: () => void;
  export let onToggleListening: () => void;

  function handleKeydown(event: KeyboardEvent) {
    if (event.key === 'Enter' && !event.shiftKey) {
      event.preventDefault();
      onSubmit();
    }
  }
</script>

<div class="composer">
  <textarea
    bind:value
    rows="3"
    placeholder="Schreibe deine Antwort oder nutze das Mikrofon."
    on:keydown={handleKeydown}
  ></textarea>

  <div class="composer-actions">
    <button class="secondary" type="button" on:click={onToggleListening}>
      {isListening ? 'Mikro stoppen' : 'Sprechen'}
    </button>
    <button class="secondary" type="button" on:click={onForgot}>Ich weiss es nicht</button>
    <button class="primary" type="button" on:click={onSubmit}>Senden</button>
  </div>

  {#if speechError}
    <p class="error">{speechError}</p>
  {/if}
</div>

<style>
  .composer {
    display: grid;
    gap: 0.75rem;
  }

  textarea {
    width: 100%;
    box-sizing: border-box;
    resize: vertical;
    min-height: 7rem;
    border: 1px solid rgba(25, 57, 49, 0.14);
    border-radius: 1rem;
    padding: 0.95rem 1rem;
    background: rgba(255, 255, 255, 0.92);
  }

  .composer-actions {
    display: flex;
    gap: 0.65rem;
    flex-wrap: wrap;
  }

  button.primary {
    background: #1f5d52;
    color: white;
  }

  button.secondary {
    background: rgba(31, 93, 82, 0.1);
    color: #19493f;
  }

  .error {
    margin: 0;
    color: #9b2c2c;
  }
</style>
