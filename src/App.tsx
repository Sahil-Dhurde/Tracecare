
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
import { MedicineTrackerPage } from './pages/MedicineTrackerPage';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { SecurityCenterPage } from './pages/SecurityCenterPage';

// New feature imports
import { AskHealthHistoryPage } from './pages/AskHealthHistoryPage';
import { MedicalReportScannerPage } from './pages/MedicalReportScannerPage';
import { ClinicRecordingPage } from './pages/ClinicRecordingPage';
import { AppointmentBookingPage } from './pages/AppointmentBookingPage';
import { RoleGuard } from './components/RoleGuard';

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
                    to={
                      currentRole === 'patient'
                        ? '/appointments'
                        : currentRole === 'admin'
                        ? '/admin'
                        : '/doctor'
                    }
                    replace
                  />
                }
              />

              <Route
                path="/doctor"
                element={
                  <RoleGuard
                    allowedRoles={['doctor', 'admin']}
                    featureName="Doctor Dashboard"
                  >
                    <DoctorDashboard />
                  </RoleGuard>
                }
              />

              <Route
                path="/records"
                element={
                  currentRole === 'patient' ? (
                    <Navigate to={`/patients/${activePatientId}`} replace />
                  ) : (
                    <PatientRecordPage directoryMode />
                  )
                }
              />

              <Route path="/patients/:id" element={<PatientRecordPage />} />
              <Route path="/summary" element={<AiSummaryPage />} />

              <Route
                path="/recording"
                element={
                  <RoleGuard
                    allowedRoles={['doctor', 'admin']}
                    featureName="Clinic Recording"
                  >
                    <ClinicRecordingPage />
                  </RoleGuard>
                }
              />

              <Route
                path="/consultation"
                element={
                  <RoleGuard
                    allowedRoles={['doctor', 'admin']}
                    featureName="Consultation Memory"
                  >
                    <ConsultationMemoryPage />
                  </RoleGuard>
                }
              />

              <Route
                path="/soap"
                element={
                  <RoleGuard
                    allowedRoles={['doctor', 'admin']}
                    featureName="SOAP Notes & Sign-Off"
                  >
                    <SoapNotesPage />
                  </RoleGuard>
                }
              />

              <Route path="/ask" element={<AskRecordPage />} />

              <Route
                path="/safety"
                element={
                  <RoleGuard
                    allowedRoles={['doctor', 'admin']}
                    featureName="Safety & Conflict Verification"
                  >
                    <SafetyConflictsPage />
                  </RoleGuard>
                }
              />

              <Route path="/appointments" element={<AppointmentBookingPage />} />
              <Route path="/portal" element={<PatientPortalPage />} />
              <Route path="/adherence" element={<MedicineTrackerPage />} />
              <Route path="/reminders" element={<FollowUpRemindersPage />} />
              <Route path="/progress" element={<HealthProgressPage />} />

              {/* Ask Health History Feature */}
              <Route
                path="/health-history"
                element={<AskHealthHistoryPage />}
              />

              {/* AI Medical Report Scanner Feature */}
              <Route
                path="/scanner"
                element={<MedicalReportScannerPage />}
              />

              <Route
                path="/admin"
                element={
                  <RoleGuard
                    allowedRoles={['admin', 'doctor']}
                    featureName="Admin & Audit Dashboard"
                  >
                    <AdminDashboardPage />
                  </RoleGuard>
                }
              />

              <Route path="/security" element={<SecurityCenterPage />} />

              <Route
                path="*"
                element={
                  <Navigate
                    to={
                      currentRole === 'patient'
                        ? '/appointments'
                        : currentRole === 'admin'
                        ? '/admin'
                        : '/doctor'
                    }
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
