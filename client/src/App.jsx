import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { LanguageProvider } from './context/LanguageContext';

import LoginPage from './pages/LoginPage';
import RegisterPage from './pages/RegisterPage';
import LandingPage from './pages/LandingPage';
import UserDashboard from './pages/user/UserDashboard';
import BrowseHalls from './pages/user/BrowseHalls';
import HallDetails from './pages/user/HallDetails';
import MyBookings from './pages/user/MyBookings';

import AdminDashboard from './pages/admin/AdminDashboard';
import ManageHalls from './pages/admin/ManageHalls';
import ManageBookings from './pages/admin/ManageBookings';
import ManageUsers from './pages/admin/ManageUsers';
import ReportsPage from './pages/admin/ReportsPage';

import ManagerRegisterPage from './pages/manager/ManagerRegisterPage';
import ManagerDashboard from './pages/manager/ManagerDashboard';
import ManagerHall from './pages/manager/ManagerHall';
import ManagerBookings from './pages/manager/ManagerBookings';
import ManagerCalendar from './pages/manager/ManagerCalendar';
import ManagerEnquiries from './pages/manager/ManagerEnquiries';
import ManagerProfile from './pages/manager/ManagerProfile';

function ProtectedRoute({ children, role }) {
  const { user, loading } = useAuth();
  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50">
        <div className="w-8 h-8 border-4 border-navy-900 border-t-teal-500 rounded-full animate-spin" />
      </div>
    );
  }
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) {
    const dest = user.role === 'admin' ? '/admin' : user.role === 'manager' ? '/manager' : '/dashboard';
    return <Navigate to={dest} replace />;
  }
  return children;
}

function HomeRedirect() {
  const { user, loading } = useAuth();
  if (loading) return null;
  if (!user) return <Navigate to="/login" replace />;
  const dest = user.role === 'admin' ? '/admin' : user.role === 'manager' ? '/manager' : '/dashboard';
  return <Navigate to={dest} replace />;
}

export default function App() {
  return (
    <LanguageProvider>
      <ToastProvider>
        <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/" element={<LandingPage />} />
            <Route path="/login" element={<LoginPage />} />
            <Route path="/register" element={<RegisterPage />} />
            <Route path="/manager/register" element={<ManagerRegisterPage />} />

            {/* Manager Routes */}
            <Route path="/manager" element={<ProtectedRoute role="manager"><ManagerDashboard /></ProtectedRoute>} />
            <Route path="/manager/hall" element={<ProtectedRoute role="manager"><ManagerHall /></ProtectedRoute>} />
            <Route path="/manager/bookings" element={<ProtectedRoute role="manager"><ManagerBookings /></ProtectedRoute>} />
            <Route path="/manager/calendar" element={<ProtectedRoute role="manager"><ManagerCalendar /></ProtectedRoute>} />
            <Route path="/manager/enquiries" element={<ProtectedRoute role="manager"><ManagerEnquiries /></ProtectedRoute>} />
            <Route path="/manager/reports" element={<ProtectedRoute role="manager"><ReportsPage /></ProtectedRoute>} />
            <Route path="/manager/profile" element={<ProtectedRoute role="manager"><ManagerProfile /></ProtectedRoute>} />

            {/* User Routes */}
            <Route
              path="/dashboard"
              element={
                <ProtectedRoute role="user">
                  <UserDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/halls"
              element={
                <ProtectedRoute role="user">
                  <BrowseHalls />
                </ProtectedRoute>
              }
            />
            <Route path="/halls/:id" element={<HallDetails />} />
            <Route
              path="/bookings"
              element={
                <ProtectedRoute role="user">
                  <MyBookings />
                </ProtectedRoute>
              }
            />

            {/* Admin Routes */}
            <Route
              path="/admin"
              element={
                <ProtectedRoute role="admin">
                  <AdminDashboard />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/halls"
              element={
                <ProtectedRoute role="admin">
                  <ManageHalls />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/bookings"
              element={
                <ProtectedRoute role="admin">
                  <ManageBookings />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/users"
              element={
                <ProtectedRoute role="admin">
                  <ManageUsers />
                </ProtectedRoute>
              }
            />
            <Route
              path="/admin/reports"
              element={
                <ProtectedRoute role="admin">
                  <ReportsPage />
                </ProtectedRoute>
              }
            />

            <Route path="*" element={<HomeRedirect />} />
          </Routes>
        </BrowserRouter>
      </AuthProvider>
    </ToastProvider>
    </LanguageProvider>
  );
}
