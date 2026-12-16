import { useCallback, useEffect, useRef, useState } from 'react';
import { useClockSync } from './useClockSync.js';

/**
 * Manages Socket.io race lifecycle, room state, clock sync, progress merging,
 * keystroke batch sending, and integrity meta events.
 *
 * @param {object|null} socket
 */
export function useRace(socket) {
  const { offset, rtt, synced, serverNow, resync } = useClockSync(socket);

  const [code, setCode] = useState('');
  const [racers, setRacers] = useState([]);
  const [status, setStatus] = useState('WAITING');
  const [startAt, setStartAt] = useState(null);
  const [textId, setTextId] = useState(null);
  const [hostId, setHostId] = useState(null);
  const [mode, setMode] = useState('QUOTE');
  const [maxPlayers, setMaxPlayers] = useState(8);
  const [raceId, setRaceId] = useState(null);
  const [text, setText] = useState('');
  const [result, setResult] = useState(null);
  const [results, setResults] = useState([]);
  const [tournament, setTournament] = useState(null);
  const [error, setError] = useState(null);

  const raceIdRef = useRef(null);
  const revealTimerRef = useRef(null);

  useEffect(() => {
    if (!socket || typeof socket.on !== 'function') {
      return undefined;
    }

    const clearRevealTimer = () => {
      if (revealTimerRef.current) {
        clearTimeout(revealTimerRef.current);
        revealTimerRef.current = null;
      }
    };

    const onRoomState = (payload) => {
      if (!payload) return;
      if (payload.code !== undefined) setCode(payload.code);
      if (Array.isArray(payload.racers)) setRacers(payload.racers);
      if (payload.status !== undefined) {
        setStatus(payload.status);
        if (payload.status === 'WAITING') {
          clearRevealTimer();
          setText('');
          setResult(null);
          setResults([]);
          setRaceId(null);
          raceIdRef.current = null;
        }
      }
      if (payload.startAt !== undefined) setStartAt(payload.startAt);
      if (payload.textId !== undefined) setTextId(payload.textId);
      if (payload.hostId !== undefined) setHostId(payload.hostId);
      if (payload.mode !== undefined) setMode(payload.mode);
      if (payload.maxPlayers !== undefined) setMaxPlayers(payload.maxPlayers);
      if (payload.tournament !== undefined) setTournament(payload.tournament);
    };

    const onRaceStart = (payload) => {
      if (!payload) return;
      clearRevealTimer();
      setRaceId(payload.raceId || null);
      raceIdRef.current = payload.raceId || null;
      if (payload.startAt !== undefined) {
        setStartAt(payload.startAt);
      }

      const incomingText = payload.text || '';
      const delayMs =
        typeof payload.startAt === 'number' ? Math.max(0, payload.startAt - serverNow()) : 0;

      if (delayMs <= 0) {
        setText(incomingText);
      } else {
        setText('');
        revealTimerRef.current = setTimeout(() => {
          setText(incomingText);
          revealTimerRef.current = null;
        }, delayMs);
      }
    };

    const onRaceProgress = (updates) => {
      if (!Array.isArray(updates) || updates.length === 0) {
        return;
      }
      const updateMap = new Map(updates.map((u) => [u.userId, u]));
      setRacers((prev) =>
        prev.map((racer) => {
          const id = racer.userId || racer.id;
          const patch = updateMap.get(id);
          return patch ? { ...racer, ...patch } : racer;
        })
      );
    };

    const onRaceResult = (payload) => {
      if (!payload) return;
      setResult(payload);
      if (payload.tournament !== undefined) {
        setTournament(payload.tournament);
      }
      if (Array.isArray(payload.results)) {
        setResults(payload.results);
      } else {
        setResults((prev) => {
          const existingIdx = prev.findIndex((item) => item.userId && item.userId === payload.userId);
          if (existingIdx >= 0) {
            const next = [...prev];
            next[existingIdx] = payload;
            return next;
          }
          return [...prev, payload].sort((a, b) => (a.place || 99) - (b.place || 99));
        });
      }
    };

    const onError = (err) => {
      setError(typeof err === 'string' ? err : err?.message || 'Socket error');
    };

    socket.on('room:state', onRoomState);
    socket.on('race:start', onRaceStart);
    socket.on('race:progress', onRaceProgress);
    socket.on('race:result', onRaceResult);
    socket.on('room:error', onError);
    socket.on('error', onError);

    return () => {
      clearRevealTimer();
      socket.off?.('room:state', onRoomState);
      socket.off?.('race:start', onRaceStart);
      socket.off?.('race:progress', onRaceProgress);
      socket.off?.('race:result', onRaceResult);
      socket.off?.('room:error', onError);
      socket.off?.('error', onError);
    };
  }, [socket, serverNow]);

  const joinQuick = useCallback(
    (selectedMode = 'QUOTE') => {
      setError(null);
      socket?.emit('room:quick', { mode: selectedMode });
    },
    [socket]
  );

  const joinRoom = useCallback(
    (roomCode) => {
      setError(null);
      socket?.emit('room:join', { code: roomCode });
    },
    [socket]
  );

  const startRace = useCallback(() => {
    socket?.emit('room:start');
  }, [socket]);

  const kickRacer = useCallback(
    (userId) => {
      socket?.emit('room:kick', { userId });
    },
    [socket]
  );

  const updateSettings = useCallback(
    (settings) => {
      socket?.emit('room:settings', settings);
    },
    [socket]
  );

  const leaveRoom = useCallback(() => {
    socket?.emit('room:leave');
  }, [socket]);

  const sendKeys = useCallback(
    ({ seq, keys }) => {
      if (!socket || !raceIdRef.current) return;
      socket.emit('race:keys', { raceId: raceIdRef.current, seq, keys });
    },
    [socket]
  );

  const sendMeta = useCallback(
    ({ type, t }) => {
      if (!socket || !raceIdRef.current) return;
      socket.emit('race:meta', { raceId: raceIdRef.current, type, t });
    },
    [socket]
  );

  return {
    code,
    racers,
    status,
    startAt,
    textId,
    hostId,
    mode,
    maxPlayers,
    raceId,
    text,
    result,
    results,
    tournament,
    error,
    offset,
    rtt,
    synced,
    serverNow,
    resync,
    joinQuick,
    joinRoom,
    startRace,
    kickRacer,
    updateSettings,
    leaveRoom,
    sendKeys,
    sendMeta,
  };
}

export default useRace;
