import axios from 'axios';
import { API_URL } from './config.js';
import { useAuthStore } from '../store/authStore.js';

export const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

api.interceptors.request.use((config) => {
  const token = useAuthStore.getState().token;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

export function extractErrorMessage(err, fallback = 'Something went wrong') {
  return (
    err?.response?.data?.error?.message ||
    err?.response?.data?.message ||
    err?.message ||
    fallback
  );
}

export async function loginUser(payload) {
  const res = await api.post('/auth/login', payload);
  return res.data.data;
}

export async function registerUser(payload) {
  const res = await api.post('/auth/register', payload);
  return res.data.data;
}

export async function loginGuest(nickname = 'Guest') {
  const res = await api.post('/auth/guest', { nickname });
  return res.data.data;
}

export async function createPrivateRoom(payload) {
  const res = await api.post('/rooms', payload);
  return res.data.data;
}

export async function getRoomInfo(code) {
  const res = await api.get(`/rooms/${encodeURIComponent(code)}`);
  return res.data.data;
}

export async function fetchRoomMetrics() {
  const res = await api.get('/rooms/metrics');
  return res.data.data;
}

export async function fetchHealth() {
  const res = await api.get('/health');
  return res.data.data;
}

export async function fetchTexts({ mode, page = 1, limit = 20, search = '' } = {}) {
  const params = { page, limit };
  if (mode) params.mode = mode;
  if (search) params.search = search;
  const res = await api.get('/texts', { params });
  return res.data.data;
}

export async function submitText(payload) {
  const res = await api.post('/texts', payload);
  return res.data.data;
}

export async function submitPracticeResult(payload) {
  const res = await api.post('/practice/result', payload);
  return res.data.data;
}

export async function fetchUserStats(username, params) {
  const res = await api.get(`/users/${encodeURIComponent(username)}/stats`, { params });
  return res.data.data;
}

export async function fetchWeakKeys() {
  const res = await api.get('/users/me/weak-keys');
  return res.data.data;
}

export async function fetchLeaderboard({ period = 'alltime', mode = '', page, limit } = {}) {
  const params = { period, page, limit };
  if (mode) params.mode = mode;
  const res = await api.get('/leaderboard', { params });
  return res.data.data;
}

export async function fetchLiveRacers() {
  const res = await api.get('/rooms/metrics');
  return res.data.data.totalRacers;
}

export async function fetchReplay(raceId, userId) {
  const res = await api.get(`/races/${encodeURIComponent(raceId)}/replay/${encodeURIComponent(userId)}`);
  return res.data.data;
}

export async function fetchAdminTexts(params = {}) {
  const res = await api.get('/admin/texts', { params });
  return res.data.data;
}

export async function updateAdminText(id, payload) {
  const res = await api.patch(`/admin/texts/${encodeURIComponent(id)}`, payload);
  return res.data.data;
}

export async function fetchAdminFlags(params = {}) {
  const res = await api.get('/admin/flags', { params });
  return res.data.data;
}

export async function updateAdminFlag(id, payload) {
  const res = await api.patch(`/admin/flags/${encodeURIComponent(id)}`, payload);
  return res.data.data;
}

export async function fetchAdminUsers(params = {}) {
  const res = await api.get('/admin/users', { params });
  return res.data.data;
}

export async function updateAdminUser(id, payload) {
  const res = await api.patch(`/admin/users/${encodeURIComponent(id)}`, payload);
  return res.data.data;
}

export async function fetchAdminMetrics() {
  const res = await api.get('/admin/metrics');
  return res.data.data;
}
