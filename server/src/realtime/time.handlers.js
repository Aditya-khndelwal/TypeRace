/**
 * Registers clock synchronization handlers (`time:ping` -> `time:pong`) on a socket.
 * @param {import('socket.io').Socket} socket
 * @param {{ nowFn?: () => number }} [options]
 */
export function registerTimeHandlers(socket, { nowFn = () => Date.now() } = {}) {
  socket.on('time:ping', (payload = {}) => {
    const t0 = typeof payload?.t0 === 'number' && Number.isFinite(payload.t0) ? payload.t0 : Date.now();
    socket.emit('time:pong', {
      t0,
      serverNow: nowFn(),
    });
  });
}
