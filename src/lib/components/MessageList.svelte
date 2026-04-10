<script lang="ts">
  import type { Message } from '../tutor';

  export let messages: Message[] = [];
</script>

<div class="messages" aria-live="polite">
  {#each messages as message (message.id)}
    <article class:learner={message.role === 'user'} class="message">
      <p>{message.text}</p>
    </article>
  {/each}
</div>

<style>
  .messages {
    overflow: auto;
    display: grid;
    gap: 0.85rem;
    padding-right: 0.2rem;
  }

  .message {
    max-width: min(90%, 44rem);
    padding: 0.95rem 1rem;
    border-radius: 1.2rem 1.2rem 1.2rem 0.45rem;
    background: #f7f4ec;
    border: 1px solid rgba(20, 44, 39, 0.07);
    line-height: 1.6;
  }

  .message p {
    margin: 0;
  }

  .message.learner {
    margin-left: auto;
    border-radius: 1.2rem 1.2rem 0.45rem 1.2rem;
    background: #d8efe3;
  }
</style>
