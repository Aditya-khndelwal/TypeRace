import React, { useEffect, useRef, useState } from 'react';
import Results from '../components/Results.jsx';
import Track from '../components/Track.jsx';
import TypingArea from '../components/TypingArea.jsx';
import {
  extractErrorMessage, fetchReplay, fetchTexts, fetchUserStats, fetchWeakKeys, submitPracticeResult,
} from '../api/client.js';
import { buildWeakKeyDrill } from '../utils/weakKeyDrill.js';
import { matchedPrefix, normalizeReplay, replayAt } from '../api/replay.js';
import { useRaceSettings } from '../hooks/useRaceSettings.js';
import { computeLocalReadout, useTyping } from '../hooks/useTyping.js';
import { useAuthStore } from '../store/authStore.js';
import { Feedback } from '../layout/Feedback.jsx';
import { playKeypressClick } from '../themes.js';

const MODES = ['QUOTE', 'CODE', 'HINGLISH', 'NUMBERS'];
const CONTROL = 'min-w-0 rounded-lg border border-pending/30 bg-background px-3 py-2 text-sm text-correct';

function PracticeRun({ text, user, onRestart, focusOnMount, ghostSource, setGhostSource }) {
  const { fontSize, sound, setFontSize, toggleSound } = useRaceSettings();
  const typingRef = useRef(null);
  const savingRef = useRef(false);
  const [score, setScore] = useState({ state: 'idle' });
  const [ghost, setGhost] = useState({ state: ghostSource === 'off' ? 'idle' : 'loading' });
  const [ghostElapsed, setGhostElapsed] = useState(0);

  async function saveResult(keys) {
    if (savingRef.current) return;
    if (!text._id || String(text._id).startsWith('drill-')) {
      const elapsed = keys.length > 0 ? keys[keys.length - 1].t : 1000;
      const local = computeLocalReadout({
        cursorIndex: text.body.length,
        correctKeystrokes: text.body.length,
        totalKeystrokes: keys.length,
        uncorrectedErrors: 0,
        elapsedMs: elapsed,
      });
      setScore({
        state: 'ready',
        result: {
          place: 1, netWpm: local.wpm, grossWpm: local.wpm, acc: local.accuracy,
          timeMs: elapsed, verified: false, series: [],
        },
      });
      return;
    }
    savingRef.current = true;
    setScore({ state: 'loading' });
    try {
      const result = await submitPracticeResult({ textId: text._id, keys });
      setScore({
        state: 'ready',
        result: {
          place: 1, netWpm: result.netWpm, grossWpm: result.grossWpm, acc: result.accuracy,
          timeMs: result.finishT, verified: result.verified === true, series: result.series || [],
        },
      });
    } catch (error) {
      setScore({ state: 'error', message: extractErrorMessage(error, 'Could not score this run') });
    } finally {
      savingRef.current = false;
    }
  }

  const typing = useTyping(text.body, {
    disabled: ghost.state === 'loading',
    onKeyEvent: () => { if (sound) playKeypressClick(false); },
    onFinish: saveResult,
  });

  useEffect(() => {
    if (focusOnMount) typingRef.current?.focus();
  }, [focusOnMount]);

  useEffect(() => {
    if (ghostSource === 'off') return undefined;
    let cancelled = false;
    async function loadGhost() {
      setGhost({ state: 'loading' });
      setGhostElapsed(0);
      try {
        let run = text.topRun;
        if (ghostSource === 'personal') {
          const profile = await fetchUserStats(user.username, { limit: 50 });
          run = (profile.recentRaces ?? [])
            .filter((race) => race.textId === text._id && !race.flagged && !race.dnf)
            .reduce((best, race) => (!best || race.netWpm > best.wpm
              ? { raceId: race.raceId, userId: user.id, wpm: race.netWpm }
              : best), null);
        }
        if (cancelled) return;
        if (!run?.raceId || !run?.userId) {
          setGhost({ state: 'empty' });
          return;
        }
        const replay = await fetchReplay(run.raceId, run.userId);
        if (cancelled) return;
        const keys = normalizeReplay(replay.keys);
        setGhost(replay.text === text.body && keys.length
          ? { state: 'ready', keys, wpm: run.wpm }
          : { state: 'empty' });
      } catch (error) {
        if (!cancelled) {
          setGhost(error?.response?.status === 404
            ? { state: 'empty' }
            : { state: 'error', message: extractErrorMessage(error, 'Could not load this replay') });
        }
      }
    }
    void loadGhost();
    return () => { cancelled = true; };
  }, [ghostSource, text, user.id, user.username]);

  const start = typing.state.startedAt;
  const finish = typing.state.finishedAt;
  const replayDuration = ghost.keys?.at(-1).t ?? 0;
  useEffect(() => {
    if (ghost.state !== 'ready' || start === null) return undefined;
    const tick = () => Math.min(replayDuration, finish ?? performance.now() - start);
    setGhostElapsed(tick());
    if (finish !== null || tick() >= replayDuration) return undefined;
    const timer = window.setInterval(() => {
      const elapsed = tick();
      setGhostElapsed(elapsed);
      if (elapsed >= replayDuration) window.clearInterval(timer);
    }, 50);
    return () => window.clearInterval(timer);
  }, [ghost.state, replayDuration, start, finish]);

  const textLength = Array.from(text.body).length;
  const ghostPos = ghost.state === 'ready' && start !== null
    ? matchedPrefix(text.body, replayAt(ghost.keys, ghostElapsed).typed) / textLength
    : 0;
  const elapsedMs = typing.keys.at(-1)?.t ?? 0;
  const readout = computeLocalReadout({ ...typing.state, elapsedMs });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex flex-wrap items-center gap-2 text-sm">
          Ghost
          <select
            className={CONTROL}
            value={ghostSource}
            disabled={start !== null}
            onChange={(event) => {
              setGhost({ state: event.target.value === 'off' ? 'idle' : 'loading' });
              setGhostSource(event.target.value);
            }}
          >
            <option value="off">Off</option>
            <option value="personal">My best recent run</option>
            <option value="top">Text top run</option>
          </select>
        </label>
        <label className="flex items-center gap-2 text-sm">
          Text size
          <input type="range" min={18} max={30} value={fontSize}
            onChange={(event) => setFontSize(Number(event.target.value))} className="w-20 accent-accent" />
        </label>
        <button type="button" className={CONTROL} onClick={toggleSound} aria-pressed={sound}>
          Sound
        </button>
        <button type="button" className={CONTROL} onClick={onRestart}>Restart</button>
      </div>

      {ghost.state === 'loading' && <p role="status">Loading ghost replay…</p>}
      {ghost.state === 'empty' && <p role="status">No saved replay is available for this text and source.</p>}
      {ghost.state === 'error' && <p role="alert" className="text-error">{ghost.message}</p>}
      {ghost.state === 'ready' && (
        <Track
          currentUserId={user.id}
          racers={[{
            userId: user.id, name: user.username, pos: typing.state.cursorIndex / textLength,
            wpm: readout.wpm, done: typing.done,
          }]}
          ghost={{
            name: ghostSource === 'personal' ? 'My best recent run' : 'Top Run',
            pos: ghostPos, wpm: ghost.wpm, done: ghostPos >= 1,
          }}
        />
      )}

      <div className="flex gap-4 font-mono text-sm">
        <span>WPM {readout.wpm}</span>
        <span>Accuracy {readout.accuracy}%</span>
      </div>
      <TypingArea
        ref={typingRef}
        text={text.body}
        charStates={typing.state.charStates}
        cursorIndex={typing.state.cursorIndex}
        hasError={typing.state.hasError}
        disabled={typing.done || ghost.state === 'loading'}
        fontSize={fontSize}
        onKeyDown={typing.handleKeyDown}
        onPaste={typing.handlePaste}
        onCompositionStart={typing.handleCompositionStart}
        onCompositionEnd={typing.handleCompositionEnd}
      />

      {score.state === 'loading' && <p role="status">Verifying your run…</p>}
      {score.state === 'error' && (
        <div role="alert" className="space-y-2 text-error">
          <p>{score.message}</p>
          <button type="button" className={CONTROL} onClick={() => void saveResult(typing.keys)}>
            Retry verification
          </button>
        </div>
      )}
      {score.state === 'ready' && (
        <Results
          result={score.result}
          results={[{ userId: user.id, name: user.username, ...score.result }]}
        />
      )}
    </div>
  );
}

export default function Practice() {
  const user = useAuthStore((state) => state.user);
  const [mode, setMode] = useState('QUOTE');
  const [textId, setTextId] = useState('');
  const [run, setRun] = useState(0);
  const [ghostChoice, setGhostChoice] = useState(null);
  const [drillText, setDrillText] = useState(null);
  const [drillLoading, setDrillLoading] = useState(false);

  const handleStartWeakDrill = async () => {
    setDrillLoading(true);
    try {
      const data = await fetchWeakKeys();
      const drill = buildWeakKeyDrill(data?.keys || []);
      setDrillText({
        _id: `drill-${Date.now()}`,
        body: drill.text,
        mode: 'DRILL',
        targetKeys: drill.targetKeys,
      });
    } catch {
      const drill = buildWeakKeyDrill([]);
      setDrillText({
        _id: `drill-${Date.now()}`,
        body: drill.text,
        mode: 'DRILL',
        targetKeys: [],
      });
    } finally {
      setDrillLoading(false);
    }
  };
  const [page, setPage] = useState(1);
  const [reload, setReload] = useState(0);
  const [catalog, setCatalog] = useState({ state: 'loading' });
  const tabHeld = useRef(false);

  useEffect(() => {
    let cancelled = false;
    setCatalog({ state: 'loading' });
    fetchTexts({ mode, page, limit: 20 })
      .then((data) => {
        if (!cancelled) setCatalog({ state: 'ready', items: data.items ?? [], totalPages: data.totalPages ?? 1 });
      })
      .catch((error) => {
        if (!cancelled) setCatalog({ state: 'error', message: extractErrorMessage(error, 'Could not load practice texts') });
      });
    return () => { cancelled = true; };
  }, [mode, page, reload]);

  useEffect(() => {
    const onKeyDown = (event) => {
      if (event.key === 'Tab') tabHeld.current = true;
      if (event.key === 'Enter' && tabHeld.current && !event.repeat) {
        event.preventDefault();
        setRun((value) => value + 1);
      }
    };
    const releaseTab = (event) => { if (event.key === 'Tab') tabHeld.current = false; };
    const resetTab = () => { tabHeld.current = false; };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', releaseTab);
    window.addEventListener('blur', resetTab);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', releaseTab);
      window.removeEventListener('blur', resetTab);
    };
  }, []);

  const text = drillText || (catalog.items?.find((item) => item._id === textId) ?? catalog.items?.[0]);
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-2xl font-bold text-accent">Solo Practice</h1>
        <p className="mt-1 text-sm text-correct/75">Hold Tab and press Enter to restart.</p>
      </header>
      <div className="flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm">
          Mode
          <select className={CONTROL} value={mode} onChange={(event) => {
            setCatalog({ state: 'loading' });
            setMode(event.target.value);
            setTextId('');
            setPage(1);
          }}>
            {MODES.map((item) => <option key={item}>{item}</option>)}
          </select>
        </label>
        {text && (
          <label className="flex min-w-0 max-w-full items-center gap-2 text-sm">
            Text
            <select className={CONTROL} value={text._id} onChange={(event) => setTextId(event.target.value)}>
              {catalog.items.map((item, index) => (
                <option key={item._id} value={item._id}>
                  {(page - 1) * 20 + index + 1}. {item.body.slice(0, 32)}
                </option>
              ))}
            </select>
          </label>
        )}
        {catalog.totalPages > 1 && (
          <div className="flex items-center gap-2 text-sm">
            <button type="button" className={CONTROL} disabled={page === 1} onClick={() => setPage(page - 1)}>Previous texts</button>
            <span>{page} / {catalog.totalPages}</span>
            <button type="button" className={CONTROL} disabled={page === catalog.totalPages} onClick={() => setPage(page + 1)}>More texts</button>
          </div>
        )}
        <button
          type="button"
          disabled={drillLoading}
          onClick={() => (drillText ? setDrillText(null) : void handleStartWeakDrill())}
          className={`rounded-lg border px-3 py-2 text-xs font-semibold transition ${
            drillText
              ? 'border-accent bg-accent/15 text-accent'
              : 'border-pending/30 bg-background text-correct hover:border-accent/60'
          }`}
        >
          {drillText ? 'Exit Weak-Key Drill' : drillLoading ? 'Building Drill...' : 'Train Weak Keys'}
        </button>
      </div>
      {drillText?.targetKeys?.length > 0 && (
        <p className="text-xs font-mono text-accent">
          Targeted keys: {drillText.targetKeys.map((k) => k.toUpperCase()).join(', ')}
        </p>
      )}
      {catalog.state === 'loading' && <Feedback state="loading">Loading practice texts…</Feedback>}
      {catalog.state === 'error' && (
        <div role="alert" className="space-y-2 text-error">
          <p>{catalog.message}</p>
          <button type="button" className={CONTROL} onClick={() => setReload(reload + 1)}>Retry texts</button>
        </div>
      )}
      {catalog.state === 'ready' && !text && <Feedback state="empty">There are no approved texts for this mode yet.</Feedback>}
      {text && <PracticeRun key={text._id + ':' + run} text={text} user={user}
        focusOnMount={run > 0} onRestart={() => setRun(run + 1)}
        ghostSource={ghostChoice?.textId === text._id ? ghostChoice.source : 'off'}
        setGhostSource={(source) => setGhostChoice({ textId: text._id, source })} />}
    </div>
  );
}
