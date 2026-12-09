import React from 'react';
import { BrowserRouter, Navigate, Route, Routes, useNavigate, useParams } from 'react-router-dom';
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

  if (!token || !user) {
    return <Navigate to="/login" replace state={{ from: `/race/${roomId}` }} />;
  }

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

export function AppRoutes() {
  return (
    <Layout>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/practice" element={<Practice />} />
        <Route path="/profile" element={<Profile />} />
        <Route path="/profile/:username" element={<Profile />} />
        <Route path="/leaderboard" element={<Leaderboard />} />
        <Route path="/submit-text" element={<SubmitText />} />
        <Route path="/admin" element={<Admin />} />
        <Route path="/create-room" element={<CreateRoom />} />
        <Route path="/race/:roomId" element={<RaceRoomWrapper />} />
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
