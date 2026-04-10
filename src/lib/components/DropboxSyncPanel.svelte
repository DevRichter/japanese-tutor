<script lang="ts">
  export let configured = false;
  export let connected = false;
  export let busy = false;
  export let autoSyncEnabled = false;
  export let status = '';
  export let error = '';
  export let lastSyncedAt = '';
  export let onConnect: () => void;
  export let onDisconnect: () => void;
  export let onUploadAll: () => void;
  export let onDownloadAll: () => void;
  export let onToggleAutoSync: () => void;
</script>

<section class="sync-panel" aria-label="Dropbox-Synchronisierung">
  <div class="copy">
    <p class="eyebrow">Dropbox</p>
    <h3>Vokabeldateien synchronisieren</h3>
    {#if configured}
      <p class="subtle">
        Verbinde Dropbox und uebertrage `nouns.md`, `verbs.md` und `particles.md`.
      </p>
    {:else}
      <p class="subtle">
        Setze `VITE_DROPBOX_APP_KEY`, damit die Synchronisierung aktiviert wird.
      </p>
    {/if}
  </div>

  <div class="actions">
    {#if connected}
      <label class="toggle">
        <input type="checkbox" checked={autoSyncEnabled} on:change={onToggleAutoSync} disabled={busy} />
        <span>Auto-Sync</span>
      </label>
      <button class="secondary" type="button" on:click={onDownloadAll} disabled={busy}>
        Alles laden
      </button>
      <button class="primary" type="button" on:click={onUploadAll} disabled={busy}>
        Alles sichern
      </button>
      <button class="ghost" type="button" on:click={onDisconnect} disabled={busy}>
        Trennen
      </button>
    {:else}
      <button class="primary" type="button" on:click={onConnect} disabled={!configured || busy}>
        Dropbox verbinden
      </button>
    {/if}
  </div>

  {#if status}
    <p class="status success">{status}</p>
  {/if}

  {#if lastSyncedAt}
    <p class="status subtle">Letzte Synchronisierung: {lastSyncedAt}</p>
  {/if}

  {#if error}
    <p class="status error">{error}</p>
  {/if}
</section>

<style>
  .sync-panel {
    display: grid;
    gap: 0.85rem;
    padding: 1rem;
    border-radius: 1.2rem;
    border: 1px solid rgba(24, 52, 45, 0.08);
    background: rgba(255, 255, 255, 0.55);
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

  .subtle {
    margin: 0;
    color: rgba(24, 52, 45, 0.7);
    line-height: 1.45;
  }

  .actions {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 0.65rem;
  }

  .toggle {
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    color: #19493f;
    font-size: 0.95rem;
  }

  button.primary {
    background: #1f5d52;
    color: white;
  }

  button.secondary,
  button.ghost {
    background: rgba(31, 93, 82, 0.1);
    color: #19493f;
  }

  button:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .status {
    margin: 0;
    font-size: 0.95rem;
  }

  .status.success {
    color: #1e5d3f;
  }

  .status.error {
    color: #9b2c2c;
  }

  .status.subtle {
    color: rgba(24, 52, 45, 0.7);
  }
</style>
