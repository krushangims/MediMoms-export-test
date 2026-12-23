import React from 'react';
import { BrowserRouter, Routes, Route, Navigate, Outlet } from 'react-router-dom';
import { ThemeProvider, CssBaseline, Box, CircularProgress } from '@mui/material';
import theme from './theme';
import { LocaleTheme } from './i18n';
import MainLayout from './layouts/MainLayout';
import { ToastProvider } from './components/ToastProvider';
import { AppProvider } from './context/AppContext';
import NotFound from './pages/NotFound';
import api from './api';
import { loadSession, isStaff, isAdmin } from './auth/session';
import SessionTimeout from './compliance/SessionTimeout';
import Features from './pages/Features';
import Login from './pages/Login';
import Pricing from './pages/Pricing';
import Signup from './pages/Signup';
import Welcome from './pages/Welcome';
import ForgotPassword from './pages/ForgotPassword';
import ResetPassword from './pages/ResetPassword';
import MyHome from './pages/MyHome';
import Dashboard from './pages/Dashboard';
import Analysis from './pages/Analysis';
import Assistant from './pages/Assistant';
import AuditLogging from './pages/AuditLogging';
import BookVisit from './pages/BookVisit';
import CarePlans from './pages/CarePlans';
import CycleTimelines from './pages/CycleTimelines';
import DataPrivacy from './pages/DataPrivacy';
import HealthRecords from './pages/HealthRecords';
import Encryption from './pages/Encryption';
import GrowthCharts from './pages/GrowthCharts';
import Immunizations from './pages/Immunizations';
import Maternity from './pages/Maternity';
import MedicationAdherence from './pages/MedicationAdherence';
import MedicationReminders from './pages/MedicationReminders';
import Messages from './pages/Messages';
import MyCycle from './pages/MyCycle';
import MyGrowth from './pages/MyGrowth';
import MyMedicines from './pages/MyMedicines';
import MyPlan from './pages/MyPlan';
import MyProgress from './pages/MyProgress';
import MyRecommendations from './pages/MyRecommendations';
import MyReminders from './pages/MyReminders';
import MyVaccinations from './pages/MyVaccinations';
import MyVideoVisits from './pages/MyVideoVisits';
import NoticesSent from './pages/NoticesSent';
import PatientHub from './pages/PatientHub';
import Patients from './pages/Patients';
import PediatricCare from './pages/PediatricCare';
import ProgressCharts from './pages/ProgressCharts';
import PublicHealthDashboard from './pages/PublicHealthDashboard';
import RecommendationRules from './pages/RecommendationRules';
import RemindersBoard from './pages/RemindersBoard';
import ScheduleBoard from './pages/ScheduleBoard';
import Telemedicine from './pages/Telemedicine';
import Uploads from './pages/Uploads';
import VideoVisits from './pages/VideoVisits';
import WorkingHours from './pages/WorkingHours';
import Help from './pages/Help';
import Notifications from './pages/Notifications';
import Profile from './pages/Profile';
import Settings from './pages/Settings';
import PrivacyPage from './pages/PrivacyPage';

// A screen that belongs to the people running this app, not to its
// customers. The menu already hides these; this is the same decision for an
// address typed straight into the bar.
//
// It is a UI affordance, not authorization -- the data still comes from the
// backend and the backend still has to check. An unknown role is treated as
// staff, so a backend that does not say who this is changes nothing.
const StaffRoute: React.FC = () => {
  const [role, setRole] = React.useState<string | null>(null);
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    let alive = true;
    loadSession().then(s => {
      if (alive) { setRole(s.role); setReady(true); }
    });
    return () => { alive = false; };
  }, []);
  if (!ready) return <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh"><CircularProgress /></Box>;
  if (!isStaff(role)) return <Navigate to="/my-home" replace />;
  return <Outlet />;
};

// /home is each person's own front door: staff to theirs, customers to
// their home. An unknown role is treated as staff, as in StaffRoute.
const HomeByRole: React.FC = () => {
  const [role, setRole] = React.useState<string | null>(null);
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    let alive = true;
    loadSession().then(s => { if (alive) { setRole(s.role); setReady(true); } });
    return () => { alive = false; };
  }, []);
  if (!ready) return <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh"><CircularProgress /></Box>;
  return <Navigate to={isStaff(role) ? "/dashboard" : "/my-home"} replace />;
};

const AdminRoute: React.FC = () => {
  const [role, setRole] = React.useState<string | null>(null);
  const [ready, setReady] = React.useState(false);
  React.useEffect(() => {
    let alive = true;
    loadSession().then(s => { if (alive) { setRole(s.role); setReady(true); } });
    return () => { alive = false; };
  }, []);
  if (!ready) return <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh"><CircularProgress /></Box>;
  if (!isAdmin(role)) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
};

const Landing: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const skipAuth = process.env.REACT_APP_SKIP_AUTH === 'true';
  const [auth, setAuth] = React.useState<'loading' | 'ok' | 'fail'>(skipAuth ? 'ok' : 'loading');
  React.useEffect(() => {
    if (skipAuth) return;
    api.get('/api/auth/me').then(() => setAuth('ok')).catch(() => setAuth('fail'));
  }, [skipAuth]);
  if (auth === 'loading') return <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh"><CircularProgress /></Box>;
  return auth === 'ok' ? <Navigate to="/home" replace /> : children;
};

const PrivateRoute: React.FC = () => {
  const skipAuth = process.env.REACT_APP_SKIP_AUTH === 'true';
  const [auth, setAuth] = React.useState<'loading' | 'ok' | 'fail'>(skipAuth ? 'ok' : 'loading');
  React.useEffect(() => {
    if (skipAuth) return;
    api.get('/api/auth/me').then(() => setAuth('ok')).catch(() => setAuth('fail'));
  }, [skipAuth]);
  if (auth === 'loading') return <Box display="flex" justifyContent="center" alignItems="center" minHeight="100vh"><CircularProgress /></Box>;
  if (auth === 'fail') return <Navigate to="/login" replace />;
  return <Outlet />;
};

const App: React.FC = () => (
  <ThemeProvider theme={theme}>
  <LocaleTheme>
    <CssBaseline />
    <AppProvider>
    <ToastProvider>
    <BrowserRouter>
      <SessionTimeout />
      <Routes>
        {/* Public pages — no sidebar */}
        <Route path="/features" element={<Features />} />
        <Route path="/login" element={<Login />} />
        <Route path="/pricing" element={<Pricing />} />
        <Route path="/signup" element={<Signup />} />
        <Route path="/" element={<Landing><Welcome /></Landing>} />
        <Route path="/forgot-password" element={<ForgotPassword />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/home" element={<HomeByRole />} />

        {/* Authenticated pages — with sidebar + auth guard */}
        <Route element={<PrivateRoute />}>
          <Route element={<MainLayout />}>
            <Route path="/my-home" element={<MyHome />} />
            <Route path="/book-visit" element={<BookVisit />} />
            <Route path="/messages" element={<Messages />} />
            <Route path="/my-cycle" element={<MyCycle />} />
            <Route path="/my-growth" element={<MyGrowth />} />
            <Route path="/my-medicines" element={<MyMedicines />} />
            <Route path="/my-plan" element={<MyPlan />} />
            <Route path="/my-progress" element={<MyProgress />} />
            <Route path="/my-recommendations" element={<MyRecommendations />} />
            <Route path="/my-reminders" element={<MyReminders />} />
            <Route path="/my-vaccinations" element={<MyVaccinations />} />
            <Route path="/my-video-visits" element={<MyVideoVisits />} />
            <Route path="/patient-hub" element={<PatientHub />} />
            <Route path="/patients" element={<Patients />} />
            <Route path="/help" element={<Help />} />
            <Route path="/notifications" element={<Notifications />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="/settings" element={<Settings />} />
            <Route element={<StaffRoute />}>
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/analysis" element={<Analysis />} />
                <Route path="/assistant" element={<Assistant />} />
                <Route path="/care-plans" element={<CarePlans />} />
                <Route path="/cycle-timelines" element={<CycleTimelines />} />
                <Route path="/data-privacy" element={<DataPrivacy />} />
                <Route path="/health-records" element={<HealthRecords />} />
                <Route path="/encryption" element={<Encryption />} />
                <Route path="/growth-charts" element={<GrowthCharts />} />
                <Route path="/immunizations" element={<Immunizations />} />
                <Route path="/maternity" element={<Maternity />} />
                <Route path="/medication-adherence" element={<MedicationAdherence />} />
                <Route path="/medication-reminders" element={<MedicationReminders />} />
                <Route path="/notices-sent" element={<NoticesSent />} />
                <Route path="/pediatric-care" element={<PediatricCare />} />
                <Route path="/progress" element={<ProgressCharts />} />
                <Route path="/public-health" element={<PublicHealthDashboard />} />
                <Route path="/recommendation-rules" element={<RecommendationRules />} />
                <Route path="/reminders-board" element={<RemindersBoard />} />
                <Route path="/schedule-board" element={<ScheduleBoard />} />
                <Route path="/telemedicine" element={<Telemedicine />} />
                <Route path="/uploads" element={<Uploads />} />
                <Route path="/video-visits" element={<VideoVisits />} />
                <Route path="/working-hours" element={<WorkingHours />} />
            </Route>
            <Route element={<AdminRoute />}>
                <Route path="/audit-logging" element={<AuditLogging />} />
            </Route>
          </Route>
        </Route>
        <Route path="*" element={<NotFound />} />
                    <Route path="/privacy" element={<PrivacyPage />} />
            </Routes>
    </BrowserRouter>
    </ToastProvider>
    </AppProvider>
  </LocaleTheme>
  </ThemeProvider>
);

export default App;
