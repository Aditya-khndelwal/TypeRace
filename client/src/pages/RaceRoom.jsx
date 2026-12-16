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

  return (
    <main className="min-h-screen bg-background text-correct p-4 sm:p-8">
      <div className="mx-auto max-w-4xl space-y-6">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h1 className="text-2xl font-bold text-accent">Race Arena</h1>
            <p className="text-xs text-pending">
              Status: <span className="font-mono text-correct">{race.status}</span> ·{' '}
              {race.synced ? `Clock synced (${Math.round(race.rtt)} ms RTT)` : 'Syncing clock...'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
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
            {isRunning && (
              <div className="flex items-center gap-4 rounded-xl bg-surface px-4 py-2 border border-pending/20 font-mono text-sm">
                <span>
                  Live: <strong className="text-accent">{readout.wpm} WPM</strong>
                </span>
                <span>
                  Acc: <strong className="text-correct">{readout.accuracy}%</strong>
                </span>
              </div>
            )}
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

        <Track racers={race.racers} currentUserId={currentUserId} />

        {race.status === 'WAITING' && (
          <WaitingRoom
            code={race.code || roomId}
            racers={race.racers}
            hostId={race.hostId}
            currentUserId={currentUserId}
            mode={race.mode}
            maxPlayers={race.maxPlayers}
            onStart={race.startRace}
            onKick={race.kickRacer}
            onChangeMode={(newMode) => race.updateSettings({ mode: newMode })}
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
        )}

        {race.status === 'FINISHED' && (
          <Results
            result={race.result}
            results={race.results}
            isGuest={isGuest}
            nextRaceInSec={nextRaceInSec}
            onSignUpClick={onSignUpClick}
          />
        )}
      </div>
    </main>
  );
}
