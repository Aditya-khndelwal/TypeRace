import React from 'react';
import { BrowserRouter, Navigate, Outlet, Route, Routes, useLocation, useNavigate, useParams } from 'react-router-dom';
import Layout from './components/Layout.jsx';
import Home from './pages/Home.jsx';
import Login from './pages/Login.jsx';
import Register from './pages/Register.jsx';
import CreateRoom from './pages/CreateRoom.jsx';
import Practice from './pages/Practice.jsx';
import Profile from './pages/Profile.jsx';
import Leaderboard from './pages/Leaderboard.jsx';
import SubmitText from './pages/SubmitText.jsx';
import Admin from './pages/Admin.jsx';
import RaceRoom from './pages/RaceRoom.jsx';
import RaceTypingLab from './pages/RaceTypingLab.jsx';
import { useAuthStore } from './store/authStore.js';

function RaceRoomWrapper() {
  const { roomId } = useParams();
  const navigate = useNavigate();
  const { token, user } = useAuthStore();

  return (
    <RaceRoom
      roomId={roomId}
      token={token}
      currentUser={user}
      onLeaveRoom={() => navigate('/')}
      onSignUpClick={() => navigate('/register')}
    />
  );
}

function RequireSession({ racer = false, admin = false }) {
  const { token, user } = useAuthStore();
  const { pathname, search } = useLocation();

  if (!token || !user || (racer && user.isGuest)) {
    return <Navigate to="/login" replace state={{ from: pathname + search, racer: racer || admin }} />;
  }
  if (admin && user.role !== 'ADMIN') return <Navigate to="/" replace />;
  return <Outlet />;
}

export function AppRoutes() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/u/:username" element={<Profile />} />
        <Route path="/profile/:username" element={<Profile />} />
        <Route path="/leaderboard" element={<Leaderboard />} />
        <Route element={<RequireSession racer />}>
          <Route path="/practice" element={<Practice />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/texts/submit" element={<SubmitText />} />
          <Route path="/submit-text" element={<Navigate to="/texts/submit" replace />} />
          <Route path="/room/new" element={<CreateRoom />} />
          <Route path="/create-room" element={<Navigate to="/room/new" replace />} />
        </Route>
        <Route element={<RequireSession admin />}>
          <Route path="/admin" element={<Admin />} />
        </Route>
        <Route element={<RequireSession />}>
          <Route path="/race/:roomId" element={<RaceRoomWrapper />} />
        </Route>
        <Route path="/typing-lab" element={<RaceTypingLab />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </Layout>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <AppRoutes />
    </BrowserRouter>
  );
}
