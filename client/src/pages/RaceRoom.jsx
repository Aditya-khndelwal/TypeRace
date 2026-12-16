import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import Countdown from '../components/Countdown.jsx';
import Results from '../components/Results.jsx';
import Track from '../components/Track.jsx';
import TypingArea from '../components/TypingArea.jsx';
import WaitingRoom from '../components/WaitingRoom.jsx';
import { useKeystrokeBatcher } from '../hooks/useKeystrokeBatcher.js';
import { useRace } from '../hooks/useRace.js';
import { useRaceSettings } from '../hooks/useRaceSettings.js';
import { computeLocalReadout, useTyping } from '../hooks/useTyping.js';
import { getSocket } from '../socket.js';
import { playKeypressClick } from '../themes.js';

const NEXT_RACE_SECONDS = 8;
const RACE_MODES = ['QUOTE', 'CODE', 'HINGLISH', 'NUMBERS'];

/**
 * Full multiplayer race room page (/race/:roomId).
 * Supports injected socket/user for unit tests and connects via getSocket(token) in production.
 */
export default function RaceRoom({
  roomId = '',
  token = null,
  currentUser = null,
  socket: injectedSocket = null,
  onLeaveRoom,
  onSignUpClick,
}) {
  const [searchParams] = useSearchParams();
  const socket = useMemo(
    () => injectedSocket || (token ? getSocket(token) : null),
    [injectedSocket, token]
  );

  const race = useRace(socket);
  const { theme, fontSize, sound, themes, setTheme, setFontSize, toggleSound } = useRaceSettings();
  const typingRef = useRef(null);
  const [raceStartPerf, setRaceStartPerf] = useState(null);
  const [elapsedMs, setElapsedMs] = useState(0);
  const [nextRaceInSec, setNextRaceInSec] = useState(null);
  const [reducedMotion, setReducedMotion] = useState(false);

  const currentUserId = currentUser?.id || currentUser?._id || currentUser?.userId || null;
  const isGuest = Boolean(currentUser?.isGuest);
  const requestedMode = searchParams.get('mode')?.trim().toUpperCase();
  const quickMode = RACE_MODES.includes(requestedMode) ? requestedMode : 'QUOTE';

  // Join room or quick-race on mount / roomId change
  useEffect(() => {
    if (!socket) return;
    if (roomId === 'quick') {
      race.joinQuick(quickMode);
    } else if (roomId) {
      race.joinRoom(roomId);
    }
  }, [socket, roomId, quickMode]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleBatch = useCallback(
    (batch) => {
      race.sendKeys(batch);
    },
    [race]
  );

  const isRunning = race.status === 'RUNNING';

  const { pushKey, flush: flushBatcher, reset: resetBatcher } = useKeystrokeBatcher({
    onBatch: handleBatch,
    active: isRunning,
    done: false,
  });

  const handleIntegrity = useCallback(
    (ev) => {
      race.sendMeta(ev);
    },
    [race]
  );

  const handleKeyEvent = useCallback(
    (ev) => {
      pushKey(ev);
      if (sound) {
        playKeypressClick(false);
      }
    },
    [pushKey, sound]
  );

  const {
    state,
    done,
    handleKeyDown,
    handlePaste,
    handleCompositionStart,
    handleCompositionEnd,
    reset: resetTyping,
  } = useTyping(race.text, {
    disabled: !isRunning || !race.text,
    startTimestamp: raceStartPerf,
    onKeyEvent: handleKeyEvent,
    onFinish: flushBatcher,
    onIntegrityEvent: handleIntegrity,
  });

  // Reset local typing state when room returns to WAITING
  useEffect(() => {
    if (race.status === 'WAITING') {
      resetTyping(null);
      resetBatcher();
      setRaceStartPerf(null);
      setElapsedMs(0);
      setNextRaceInSec(null);
    }
  }, [race.status, resetTyping, resetBatcher]);

  // Display-only live WPM ticker while running
  useEffect(() => {
    if (!isRunning || raceStartPerf === null || done) {
      return undefined;
    }
    const id = setInterval(() => {
      setElapsedMs(Math.max(0, Math.round(performance.now() - raceStartPerf)));
    }, 200);
    return () => clearInterval(id);
  }, [isRunning, raceStartPerf, done]);

  // 8-second next-race countdown on FINISHED screen
  useEffect(() => {
    if (race.status !== 'FINISHED') {
      setNextRaceInSec(null);
      return undefined;
    }
    setNextRaceInSec(NEXT_RACE_SECONDS);
    const id = setInterval(() => {
      setNextRaceInSec((prev) => (prev !== null && prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [race.status]);

  const handleGo = useCallback(() => {
    setRaceStartPerf(performance.now());
    typingRef.current?.focus();
  }, []);

  const handleLeave = useCallback(() => {
    race.leaveRoom();
    onLeaveRoom?.();
  }, [race, onLeaveRoom]);

  const readout = computeLocalReadout({
    cursorIndex: state.cursorIndex,
    correctKeystrokes: state.correctKeystrokes,
    totalKeystrokes: state.totalKeystrokes,
    uncorrectedErrors: state.uncorrectedErrors,
    elapsedMs,
  });

  const progressPct = race.text
    ? Math.min(100, Math.round((state.cursorIndex / Math.max(1, race.text.length)) * 100))
    : 0;

  const modeTitle =
    race.mode === 'CODE'
      ? 'CODE SNIPPETS'
      : race.mode === 'HINGLISH'
        ? 'HINGLISH'
        : race.mode === 'NUMBERS'
          ? 'NUMBERS'
          : 'ENGLISH QUOTES';

  return (
    <main className="min-h-screen bg-background text-correct py-2">
      <div className="mx-auto max-w-6xl space-y-5">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div className="space-y-1">
            <div className="flex items-center gap-2 text-[11px] font-mono uppercase tracking-wider text-pending">
              <span className="inline-flex items-center gap-1.5 rounded bg-error/15 px-2 py-0.5 text-error font-bold">
                <span className="h-1.5 w-1.5 rounded-full bg-error animate-pulse" />
                {race.status}
              </span>
              <span>Room {race.code || roomId}</span>
              <span>·</span>
              <span>
                {race.synced ? `${Math.round(race.rtt)} ms RTT` : 'Syncing clock...'}
              </span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-black italic tracking-tight uppercase">
              <span className="text-correct">{modeTitle.split(' ')[0]} </span>
              <span className="text-accent">{modeTitle.split(' ').slice(1).join(' ') || 'ARENA'}</span>
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setReducedMotion((v) => !v)}
              aria-pressed={reducedMotion}
              className="rounded-lg bg-surface border border-pending/25 px-3 py-1.5 text-xs text-correct hover:border-accent/60 transition"
            >
              Reduced motion: {reducedMotion ? 'On' : 'Off'}
            </button>
            <select
              aria-label="Theme"
              value={theme}
              onChange={(e) => setTheme(e.target.value)}
              className="rounded-lg bg-surface border border-pending/25 px-2.5 py-1.5 text-xs text-correct outline-none focus:border-accent"
            >
              {themes.map((t) => (
                <option key={t.id} value={t.id}>
                  {t.label}
                </option>
              ))}
            </select>
            <select
              aria-label="Font size"
              value={fontSize}
              onChange={(e) => setFontSize(Number(e.target.value))}
              className="rounded-lg bg-surface border border-pending/25 px-2.5 py-1.5 text-xs text-correct outline-none focus:border-accent"
            >
              <option value={22}>22px</option>
              <option value={24}>24px</option>
              <option value={26}>26px</option>
            </select>
            <button
              type="button"
              onClick={toggleSound}
              aria-pressed={sound}
              className="rounded-lg bg-surface border border-pending/25 px-2.5 py-1.5 text-xs text-correct hover:border-accent/60 transition"
            >
              Sound: {sound ? 'On' : 'Off'}
            </button>
            <button
              type="button"
              onClick={handleLeave}
              className="rounded-lg bg-surface border border-pending/25 px-3 py-1.5 text-xs font-medium text-correct hover:border-error/60 transition"
            >
              Leave ↗
            </button>
          </div>
        </header>

        {race.error && (
          <div
            role="alert"
            className="rounded-xl border border-error/50 bg-error/10 px-4 py-3 text-sm text-error"
          >
            {race.error}
          </div>
        )}

        <Track
          racers={race.racers}
          currentUserId={currentUserId}
          reducedMotion={reducedMotion}
          status={race.status}
        />

        {race.status === 'WAITING' && (
          <WaitingRoom
            code={race.code || roomId}
            racers={race.racers}
            hostId={race.hostId}
            currentUserId={currentUserId}
            mode={race.mode}
            maxPlayers={race.maxPlayers}
            tournament={race.tournament}
            onStart={race.startRace}
            onKick={race.kickRacer}
            onChangeMode={(newMode) => race.updateSettings({ mode: newMode })}
            onToggleTournament={(enabled) => race.updateSettings({ tournament: enabled })}
            onLeave={handleLeave}
          />
        )}

        <Countdown
          startAt={race.startAt}
          serverNow={race.serverNow}
          active={race.status === 'COUNTDOWN'}
          onGo={handleGo}
        />

        {(race.status === 'COUNTDOWN' || race.status === 'RUNNING') && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
            <div className="lg:col-span-9 rounded-xl bg-surface border border-pending/20 p-4 space-y-3">
              <div className="flex items-center justify-between text-[11px] font-mono uppercase tracking-wider text-pending">
                <span>Type the passage</span>
                <span>
                  {state.cursorIndex} / {race.text ? race.text.length : 0} chars
                </span>
              </div>
              <TypingArea
                ref={typingRef}
                text={race.text || 'Get ready... text reveals at GO'}
                charStates={race.text ? state.charStates : []}
                cursorIndex={race.text ? state.cursorIndex : 0}
                fontSize={fontSize}
                disabled={!isRunning || !race.text || done}
                onKeyDown={handleKeyDown}
                onPaste={handlePaste}
                onCompositionStart={handleCompositionStart}
                onCompositionEnd={handleCompositionEnd}
              />
            </div>

            <aside className="lg:col-span-3 rounded-xl bg-surface border border-pending/20 p-4 flex flex-col justify-between space-y-4 font-mono">
              <div>
                <div className="text-[11px] uppercase tracking-wider text-pending">Live WPM</div>
                <div className="text-4xl font-black italic text-accent mt-1">{readout.wpm}</div>
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] text-pending">
                  <span>PROGRESS</span>
                  <span className="text-correct">{progressPct}%</span>
                </div>
                <div className="grid grid-cols-10 gap-1">
                  {Array.from({ length: 10 }, (_, i) => (
                    <span
                      key={i}
                      className={`h-2.5 rounded-sm ${
                        progressPct >= (i + 1) * 10 ? 'bg-accent' : 'bg-background border border-pending/20'
                      }`}
                    />
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between text-xs pt-2 border-t border-pending/15">
                <span className="text-pending">ACCURACY</span>
                <span className="font-bold text-correct">{readout.accuracy}%</span>
              </div>
            </aside>
          </div>
        )}

        {race.status === 'FINISHED' && (
          <Results
            result={race.result}
            results={race.results}
            tournament={race.tournament}
            isGuest={isGuest}
            nextRaceInSec={nextRaceInSec}
            onSignUpClick={onSignUpClick}
          />
        )}
      </div>
    </main>
  );
}
