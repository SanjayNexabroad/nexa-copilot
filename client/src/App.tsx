import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { LandingPage } from './pages/LandingPage';
import { AuthPage } from './pages/AuthPage';
import { AdminDashboard } from './pages/AdminDashboard';
import { StudentIntakePage } from './pages/StudentIntakePage';
import { StudentReportPage } from './pages/StudentReportPage';
import { CounselorReportPage } from './pages/CounselorReportPage';

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<AuthPage mode="login" />} />
        <Route path="/signup" element={<AuthPage mode="signup" />} />
        <Route path="/admin" element={<AdminDashboard />} />
        <Route path="/s/:token" element={<StudentReportPage />} />
        <Route path="/c/:token" element={<CounselorReportPage />} />
        <Route path="/:agency_slug" element={<StudentIntakePage />} />
      </Routes>
    </BrowserRouter>
  );
}

export default App;
