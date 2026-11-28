import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';

import { LoginPage, getHomeRouteForRole } from './pages/auth/LoginPage';
import { RegisterPage } from './pages/auth/RegisterPage';

import { UserDashboardPage } from './pages/user/UserDashboardPage';
import { DevicesListPage } from './pages/user/DevicesListPage';
import { AddEditDevicePage } from './pages/user/AddEditDevicePage';
import { DeviceDetailsPage } from './pages/user/DeviceDetailsPage';
import { DocumentsPage } from './pages/user/DocumentsPage';
import { CheckScannedDocPage } from './pages/user/CheckScannedDocPage';
import { ReportProblemPage } from './pages/user/ReportProblemPage';

import { RepairRequestsPage } from './pages/shared/RepairRequestsPage';
import { RequestDetailsPage } from './pages/shared/RequestDetailsPage';
import { RepairHistoryPage } from './pages/shared/RepairHistoryPage';
import { RepairOrReplacePage } from './pages/shared/RepairOrReplacePage';
import { NotificationsPage } from './pages/shared/NotificationsPage';
import { SharedPassportPage } from './pages/shared/SharedPassportPage';

import { StaffDashboardPage } from './pages/staff/StaffDashboardPage';

import { AdminDashboardPage } from './pages/admin/AdminDashboardPage';
import { ManageUsersPage } from './pages/admin/ManageUsersPage';
import { UserDevicesPage } from './pages/admin/UserDevicesPage';
import { AssignTechnicianPage } from './pages/admin/AssignTechnicianPage';
import { SystemProblemsPage } from './pages/admin/SystemProblemsPage';
import { AdminReportsPage } from './pages/admin/AdminReportsPage';

import type { UserRole } from './types';

function ProtectedRoute({ children, roles }: { children: React.ReactNode; roles?: UserRole[] }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#F7F8F5] text-sm text-[#7B8786]">
        Loading EquipCare...
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (roles && !roles.includes(user.role)) {
    return <Navigate to={getHomeRouteForRole(user.role)} replace />;
  }
  return <>{children}</>;
}

function RootRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  return <Navigate to={getHomeRouteForRole(user.role)} replace />;
}

export default function App() {
  return (
    <ToastProvider>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<Navigate to="/login" replace />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/passport/shared/:token" element={<SharedPassportPage />} />

            {/* User Routes */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute roles={['User']}>
                  <UserDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/devices"
              element={
                <ProtectedRoute roles={['User', 'Admin']}>
                  <DevicesListPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/devices/new"
              element={
                <ProtectedRoute roles={['User', 'Admin']}>
                  <AddEditDevicePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/devices/:id"
              element={
                <ProtectedRoute>
                  <DeviceDetailsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/devices/:id/edit"
              element={
                <ProtectedRoute roles={['User', 'Admin']}>
                  <AddEditDevicePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/documents"
              element={
                <ProtectedRoute roles={['User', 'Admin']}>
                  <DocumentsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/documents/scan/:id"
              element={
                <ProtectedRoute roles={['User', 'Admin']}>
                  <CheckScannedDocPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/requests/new"
              element={
                <ProtectedRoute roles={['User', 'Admin']}>
                  <ReportProblemPage />
                </ProtectedRoute>
              }
            />

            {/* Shared Routes */}
            <Route
              path="/requests"
              element={
                <ProtectedRoute roles={['User', 'Admin']}>
                  <RepairRequestsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/requests/:id"
              element={
                <ProtectedRoute>
                  <RequestDetailsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/repair-history"
              element={
                <ProtectedRoute>
                  <RepairHistoryPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/repair-or-replace"
              element={
                <ProtectedRoute roles={['User', 'Admin']}>
                  <RepairOrReplacePage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/notifications"
              element={
                <ProtectedRoute>
                  <NotificationsPage />
                </ProtectedRoute>
              }
            />

            {/* Maintenance Staff Routes */}
            <Route
              path="/staff/requests"
              element={
                <ProtectedRoute roles={['Maintenance Staff']}>
                  <StaffDashboardPage />
                </ProtectedRoute>
              }
            />

            {/* Admin Routes */}
            <Route
              path="/admin/dashboard"
              element={
                <ProtectedRoute roles={['Admin']}>
                  <AdminDashboardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute roles={['Admin']}>
                  <ManageUsersPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users/:id/devices"
              element={
                <ProtectedRoute roles={['Admin']}>
                  <UserDevicesPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/assign"
              element={
                <ProtectedRoute roles={['Admin']}>
                  <AssignTechnicianPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/problems"
              element={
                <ProtectedRoute roles={['Admin']}>
                  <SystemProblemsPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <ProtectedRoute roles={['Admin']}>
                  <AdminReportsPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<RootRedirect />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
  );
}
