export const THEMES = {
  'arcade-clean': {
    id: 'arcade-clean',
    label: 'Arcade Clean',
    tokens: {
      background: '#0F1115',
      surface: '#1A1D24',
      correct: '#E8EAF0',
      pending: '#5B6170',
      error: '#F43F5E',
      accent: '#FACC15',
    },
  },
  'midnight-cyan': {
    id: 'midnight-cyan',
    label: 'Midnight Cyan',
    tokens: {
      background: '#090D16',
      surface: '#111827',
      correct: '#E2E8F0',
      pending: '#64748B',
      error: '#FB7185',
      accent: '#22D3EE',
    },
  },
  'forest-terminal': {
    id: 'forest-terminal',
    label: 'Forest Terminal',
    tokens: {
      background: '#0A120E',
      surface: '#132019',
      correct: '#DCFCE7',
      pending: '#4D7C5F',
      error: '#F87171',
      accent: '#4ADE80',
    },
  },
  'high-contrast': {
    id: 'high-contrast',
    label: 'High Contrast',
    tokens: {
      background: '#000000',
      surface: '#121212',
      correct: '#FFFFFF',
      pending: '#9CA3AF',
      error: '#FF4D6D',
      accent: '#FFE600',
    },
  },
};

export const THEME_LIST = Object.values(THEMES);

export function applyTheme(themeId) {
  const theme = THEMES[themeId] || THEMES['arcade-clean'];
  if (typeof document === 'undefined') {
    return theme;
  }
  const root = document.documentElement;
  root.dataset.theme = theme.id;
  root.style.setProperty('--tr-bg', theme.tokens.background);
  root.style.setProperty('--tr-surface', theme.tokens.surface);
  root.style.setProperty('--tr-correct', theme.tokens.correct);
  root.style.setProperty('--tr-pending', theme.tokens.pending);
  root.style.setProperty('--tr-error', theme.tokens.error);
  root.style.setProperty('--tr-accent', theme.tokens.accent);
  return theme;
}

let sharedAudioCtx = null;

/**
 * Zero-latency Web Audio API keypress click sound.
 */
export function playKeypressClick(isError = false) {
  if (typeof window === 'undefined') {
    return;
  }
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    return;
  }
  try {
    if (!sharedAudioCtx) {
      sharedAudioCtx = new AudioCtx();
    }
    if (sharedAudioCtx.state === 'suspended') {
      sharedAudioCtx.resume?.();
    }
    const osc = sharedAudioCtx.createOscillator();
    const gain = sharedAudioCtx.createGain();
    osc.type = isError ? 'sawtooth' : 'triangle';
    osc.frequency.value = isError ? 190 : 520;
    gain.gain.setValueAtTime(0.05, sharedAudioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, sharedAudioCtx.currentTime + 0.035);
    osc.connect(gain);
    gain.connect(sharedAudioCtx.destination);
    osc.start();
    osc.stop(sharedAudioCtx.currentTime + 0.04);
  } catch {
    // Ignore audio errors in headless/restricted environments
  }
}
