import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Results from '../components/Results.jsx';
import Track from '../components/Track.jsx';
import TypingArea from '../components/TypingArea.jsx';
import { extractErrorMessage, fetchTexts, submitPracticeResult } from '../api/client.js';
import { useRaceSettings } from '../hooks/useRaceSettings.js';
import { computeLocalReadout, useTyping } from '../hooks/useTyping.js';
import { useAuthStore } from '../store/authStore.js';
import { playKeypressClick } from '../themes.js';

const MODES = ['QUOTE', 'CODE', 'HINGLISH', 'NUMBERS'];
const FALLBACK_TEXT = {
  _id: null,
  body: 'Consistent practice at a steady rhythm always beats frantic bursts of speed followed by mistakes.',
  mode: 'QUOTE',
};

export default function Practice() {
  const { token, user } = useAuthStore();
  const isRacer = Boolean(token && user && !user.isGuest);
  const { fontSize, sound, setFontSize, toggleSound } = useRaceSettings();

  const [mode, setMode] = useState('QUOTE');
  const [texts, setTexts] = useState([]);
  const [textIndex, setTextIndex] = useState(0);
  const [loadingText, setLoadingText] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [serverResult, setServerResult] = useState(null);
  const [useGhost, setUseGhost] = useState(false);
  const [ghostPos, setGhostPos] = useState(0);
  const [error, setError] = useState('');

  const typingRef = useRef(null);
  const startTimeRef = useRef(null);
  const keyLogRef = useRef([]);
  const tabDownRef = useRef(false);

  const currentTextDoc = useMemo(() => {
    if (texts.length > 0) {
      return texts[textIndex % texts.length];
    }
    return FALLBACK_TEXT;
  }, [texts, textIndex]);

  const loadModeTexts = useCallback(async (selectedMode) => {
    setLoadingText(true);
    setError('');
    try {
      const data = await fetchTexts({ mode: selectedMode, limit: 20 });
      setTexts(Array.isArray(data?.items) ? data.items : []);
      setTextIndex(0);
    } catch (err) {
      setError(extractErrorMessage(err, 'Could not load practice texts; using fallback'));
      setTexts([]);
    } finally {
      setLoadingText(false);
    }
  }, []);

  useEffect(() => {
    void loadModeTexts(mode);
  }, [mode, loadModeTexts]);

  const handleKeyEvent = useCallback(
    (ev) => {
      if (startTimeRef.current === null) {
        startTimeRef.current = performance.now() - (ev.t || 0);
      }
      keyLogRef.current.push(ev);
      if (sound) {
        playKeypressClick(false);
      }
    },
    [sound]
  );

  const typing = useTyping(currentTextDoc.body, {
    disabled: loadingText || Boolean(serverResult),
    onKeyEvent: handleKeyEvent,
  });

  const restartPractice = useCallback(
    (advance = false) => {
      startTimeRef.current = null;
      keyLogRef.current = [];
      setGhostPos(0);
      setServerResult(null);
      setError('');
      typing.reset();
      if (advance && texts.length > 1) {
        setTextIndex((i) => (i + 1) % texts.length);
      }
      requestAnimationFrame(() => typingRef.current?.focus());
    },
    [texts.length, typing]
  );

  const ghostWpm = Number(currentTextDoc?.topRun?.wpm) || 65;

  // Advance ghost car while typing in Ghost Practice mode
  useEffect(() => {
    if (!useGhost || typing.state.startedAt === null || typing.done) {
      return undefined;
    }
    const charsPerMs = (ghostWpm * 5) / 60000;
    const targetLen = Math.max(1, currentTextDoc.body.length);
    const interval = setInterval(() => {
      const elapsed = Math.max(0, performance.now() - (startTimeRef.current || performance.now()));
      setGhostPos(Math.min(1, (elapsed * charsPerMs) / targetLen));
    }, 100);
    return () => clearInterval(interval);
  }, [useGhost, typing.state.startedAt, typing.done, ghostWpm, currentTextDoc.body.length]);

  // Tab+Enter instant restart
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === 'Tab') {
        tabDownRef.current = true;
      } else if (e.key === 'Enter' && tabDownRef.current) {
        e.preventDefault();
        restartPractice(false);
      }
    };
    const onKeyUp = (e) => {
      if (e.key === 'Tab') {
        tabDownRef.current = false;
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [restartPractice]);

  // Submit practice result when completed
  useEffect(() => {
    if (!typing.done || serverResult || submitting) return;

    const keys = keyLogRef.current;
    if (!isRacer || !currentTextDoc._id) {
      const elapsedMs = keys.length > 0 ? keys[keys.length - 1].t : 1000;
      const readout = computeLocalReadout(typing.state, elapsedMs);
      setServerResult({
        place: 1,
        netWpm: readout.wpm,
        grossWpm: readout.wpm,
        acc: readout.accuracy,
        timeMs: elapsedMs,
        verified: false,
        flagged: false,
        series: [],
      });
      return;
    }

    setSubmitting(true);
    submitPracticeResult({ textId: currentTextDoc._id, keys })
      .then((res) => {
        setServerResult({
          place: 1,
          netWpm: res.netWpm,
          grossWpm: res.grossWpm,
          acc: res.accuracy,
          timeMs: res.finishT,
          verified: !res.flagged,
          flagged: Boolean(res.flagged),
          reasons: res.reasons || [],
          isPersonalBest: Boolean(res.isNewPersonalBest),
          series: res.series || [],
        });
      })
      .catch((err) => {
        setError(extractErrorMessage(err, 'Failed to submit practice result'));
      })
      .finally(() => {
        setSubmitting(false);
      });
  }, [typing.done, typing.state, serverResult, submitting, isRacer, currentTextDoc]);

  const elapsedMs = keyLogRef.current.length > 0 ? keyLogRef.current[keyLogRef.current.length - 1].t : 0;
  const readout = computeLocalReadout(typing.state, elapsedMs);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-accent">Solo Practice</h1>
          <p className="text-xs text-pending">
            Press <kbd className="px-1.5 py-0.5 rounded bg-surface border border-pending/30">Tab</kbd> +{' '}
            <kbd className="px-1.5 py-0.5 rounded bg-surface border border-pending/30">Enter</kbd> to
            restart anytime.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {MODES.map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                setMode(m);
                restartPractice(false);
              }}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                mode === m
                  ? 'bg-accent text-background'
                  : 'bg-surface border border-pending/20 text-pending hover:text-correct'
              }`}
            >
              {m}
            </button>
          ))}
        </div>
      </div>

      {error && (
        <div role="alert" className="rounded-lg border border-error/50 bg-error/10 px-3 py-2 text-sm text-error">
          {error}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-surface border border-pending/20 px-4 py-2.5 text-xs">
        <div className="flex items-center gap-4 font-mono">
          <span>
            WPM: <strong className="text-accent">{readout.wpm}</strong>
          </span>
          <span>
            ACC: <strong className="text-correct">{readout.accuracy}%</strong>
          </span>
        </div>

        <div className="flex items-center gap-3">
          <label className="flex items-center gap-1.5 text-pending">
            Size
            <input
              type="range"
              min={18}
              max={30}
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              className="w-20 accent-accent"
            />
          </label>
          <button
            type="button"
            onClick={() => setUseGhost((g) => !g)}
            className={`rounded border px-2 py-1 transition ${
              useGhost
                ? 'border-accent bg-accent/15 text-accent'
                : 'border-pending/30 text-pending hover:text-correct'
            }`}
          >
            Ghost: {useGhost ? `${ghostWpm} WPM` : 'Off'}
          </button>
          <button
            type="button"
            onClick={toggleSound}
            className="rounded border border-pending/30 px-2 py-1 text-pending hover:text-correct"
          >
            Sound: {sound ? 'On' : 'Off'}
          </button>
          <button
            type="button"
            onClick={() => restartPractice(false)}
            className="rounded border border-pending/30 px-2.5 py-1 text-correct hover:border-accent"
          >
            Restart
          </button>
          <button
            type="button"
            onClick={() => restartPractice(true)}
            className="rounded bg-accent/15 border border-accent/40 px-2.5 py-1 text-accent hover:bg-accent/25"
          >
            Next Text
          </button>
        </div>
      </div>

      {useGhost && !loadingText && (
        <Track
          currentUserId={user?.id || 'local'}
          racers={[
            {
              userId: user?.id || 'local',
              name: user?.username || user?.name || 'You',
              pos: Math.min(1, typing.state.cursorIndex / Math.max(1, currentTextDoc.body.length)),
              wpm: readout.wpm,
              done: typing.done,
            },
            {
              userId: 'ghost',
              name: 'Top Run',
              isGhost: true,
              pos: ghostPos,
              wpm: ghostWpm,
              done: ghostPos >= 1,
            },
          ]}
        />
      )}

      {loadingText ? (
        <div className="rounded-xl bg-surface border border-pending/20 p-6 text-sm text-pending">
          Loading practice text...
        </div>
      ) : (
        <TypingArea
          ref={typingRef}
          text={currentTextDoc.body}
          charStates={typing.state.charStates}
          cursorIndex={typing.state.cursorIndex}
          hasError={typing.state.hasError}
          disabled={Boolean(serverResult)}
          fontSizePx={fontSize}
          onKeyDown={typing.handleKeyDown}
          onPaste={typing.handlePaste}
          onCompositionStart={typing.handleCompositionStart}
          onCompositionEnd={typing.handleCompositionEnd}
        />
      )}

      {serverResult && (
        <Results
          result={serverResult}
          results={[
            {
              userId: user?.id || 'local',
              name: user?.username || user?.name || 'You',
              ...serverResult,
            },
          ]}
          isGuest={!isRacer}
          isPersonalBest={Boolean(serverResult.isPersonalBest)}
        />
      )}
    </div>
  );
}
