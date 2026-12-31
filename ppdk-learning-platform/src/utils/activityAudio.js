// START - PART ZULAIKHA (MODULE 3: ACTIVITY AUDIO)
let currentAudio = null;

export function playActivityAudio(fileName, enabled = true) {
  if (!enabled) return;

  if (currentAudio) {
    currentAudio.pause();
    currentAudio.currentTime = 0;
  }

  currentAudio = new Audio(`/audio/${fileName}`);
  currentAudio.play().catch(() => {});
}
// END - PART ZULAIKHA (MODULE 3: ACTIVITY AUDIO)
