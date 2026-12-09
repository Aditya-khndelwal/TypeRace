import { io } from 'socket.io-client';
import { SOCKET_URL } from './api/config.js';

let activeSocket = null;

/**
 * Create a new authenticated Socket.io client instance for TypeRace.
 * @param {string} token - JWT access token or guest token
 */
export function createRaceSocket(token) {
  return io(SOCKET_URL, {
    auth: { token },
    autoConnect: true,
    transports: ['websocket', 'polling'],
  });
}

/**
 * Get or create the shared race socket for the current token.
 * @param {string} token
 */
export function getSocket(token) {
  if (!token) {
    return null;
  }
  if (activeSocket && activeSocket.auth?.token === token) {
    if (!activeSocket.connected) {
      activeSocket.connect();
    }
    return activeSocket;
  }
  if (activeSocket) {
    activeSocket.disconnect();
  }
  activeSocket = createRaceSocket(token);
  return activeSocket;
}

/**
 * Disconnect and clear the shared race socket.
 */
export function disconnectSocket() {
  if (activeSocket) {
    activeSocket.disconnect();
    activeSocket = null;
  }
}
