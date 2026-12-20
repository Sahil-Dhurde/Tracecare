import React from 'react';
import { Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { useTraceCare } from './context/TraceCareContext';
import { LoginPage } from './pages/LoginPage';
import { DoctorDashboard } from './pages/DoctorDashboard';
import { PatientRecordPage } from './pages/PatientRecordPage';
import { AiSummaryPage } from './pages/AiSummaryPage';
import { ConsultationMemoryPage } from './pages/ConsultationMemoryPage';
import { SoapNotesPage } from './pages/SoapNotesPage';
import { AskRecordPage } from './pages/AskRecordPage';
import { SafetyConflictsPage } from './pages/SafetyConflictsPage';
import { PatientPortalPage } from './pages/PatientPortalPage';
import { FollowUpRemindersPage } from './pages/FollowUpRemindersPage';
import { HealthProgressPage } from './pages/HealthProgressPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';

const App: React.FC = () => {
  const { currentRole, activePatientId } = useTraceCare();

  if (!currentRole) {
    return (
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        <Route path="*" element={<Navigate to="/login" replace />} />
      </Routes>
    );
  }

  return (
    <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route
        path="*"
        element={
          <Layout>
            <Routes>
              <Route
                path="/"
                element={
                  <Navigate
                    to={currentRole === 'patient' ? '/portal' : currentRole === 'admin' ? '/admin' : '/doctor'}
                    replace
                  />
                }
              />
              <Route path="/doctor" element={<DoctorDashboard />} />
              <Route path="/records" element={<Navigate to={`/patients/${activePatientId}`} replace />} />
              <Route path="/patients/:id" element={<PatientRecordPage />} />
              <Route path="/summary" element={<AiSummaryPage />} />
              <Route path="/consultation" element={<ConsultationMemoryPage />} />
              <Route path="/soap" element={<SoapNotesPage />} />
              <Route path="/ask" element={<AskRecordPage />} />
              <Route path="/safety" element={<SafetyConflictsPage />} />
              <Route path="/portal" element={<PatientPortalPage />} />
              <Route path="/reminders" element={<FollowUpRemindersPage />} />
              <Route path="/progress" element={<HealthProgressPage />} />
              <Route path="/admin" element={<AdminDashboardPage />} />
              <Route
                path="*"
                element={
                  <Navigate
                    to={currentRole === 'patient' ? '/portal' : currentRole === 'admin' ? '/admin' : '/doctor'}
                    replace
                  />
                }
              />
            </Routes>
          </Layout>
        }
      />
    </Routes>
  );
};

export default App;
