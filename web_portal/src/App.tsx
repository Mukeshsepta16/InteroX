
import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';

import { AuthProvider, homeFor, useAuth } from './context/AuthContext';
import { Layout, NAV_ROLES } from './components/Layout';

import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { RegisterPage } from './pages/RegisterPage';
import { AccountPage } from './pages/AccountPage';
import { DashboardPage } from './pages/DashboardPage';
import { AiStudioPage } from './pages/AiStudioPage';
import { RepairsPage } from './pages/RepairsPage';
import { ProjectsPage } from './pages/ProjectsPage';
import { BookingsPage } from './pages/BookingsPage';
import { QuotationsPage } from './pages/QuotationsPage';
import { InvoicePage } from './pages/InvoicePage';
import { UserManagementPage } from './pages/UserManagementPage';
import { SupportPage } from './pages/SupportPage';
import { PortfolioPage } from './pages/PortfolioPage';
import { CatalogPage } from './pages/CatalogPage';
import { ReportsPage } from './pages/ReportsPage';
import { SettingsPage } from './pages/SettingsPage';
import { RateCardPage } from './pages/RateCardPage';
import VendorPage from './pages/VendorPage';

const ProtectedRoute: React.FC<{
  path: string;
  children: React.ReactNode;
}> = ({ path, children }) => {
  const { user } = useAuth();

  if (!user) {
    return <Navigate to="/login" replace />;
  }

  const allowedRoles = NAV_ROLES[path] || [];

  if (!allowedRoles.includes(user.role)) {
    return <Navigate to={homeFor(user.role)} replace />;
  }

  return <>{children}</>;
};

export const App: React.FC = () => {
  return (
    <AuthProvider>
      <BrowserRouter>
        <Routes>

          {/* Public pages */}
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />

          {/* Authenticated application */}
          <Route element={<Layout />}>

            {/* Customer dashboard */}
            <Route
              path="account"
              element={
                <ProtectedRoute path="/account">
                  <AccountPage />
                </ProtectedRoute>
              }
            />

            {/* Customer and permitted staff pages */}
            <Route
              path="ai-studio"
              element={
                <ProtectedRoute path="/ai-studio">
                  <AiStudioPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="projects"
              element={
                <ProtectedRoute path="/projects">
                  <ProjectsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="bookings"
              element={
                <ProtectedRoute path="/bookings">
                  <BookingsPage />
                </ProtectedRoute>
              }
            />

            {/* Customer Repairs & Maintenance */}
            <Route
              path="repairs"
              element={
                <ProtectedRoute path="/repairs">
                  <RepairsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="quotations"
              element={
                <ProtectedRoute path="/quotations">
                  <QuotationsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="support"
              element={
                <ProtectedRoute path="/support">
                  <SupportPage />
                </ProtectedRoute>
              }
            />

            {/* Staff-only and admin pages */}
            <Route
              path="dashboard"
              element={
                <ProtectedRoute path="/dashboard">
                  <DashboardPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="finance"
              element={
                <ProtectedRoute path="/finance">
                  <InvoicePage />
                </ProtectedRoute>
              }
            />

            <Route
              path="portfolio"
              element={
                <ProtectedRoute path="/portfolio">
                  <PortfolioPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="catalog"
              element={
                <ProtectedRoute path="/catalog">
                  <CatalogPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="users"
              element={
                <ProtectedRoute path="/users">
                  <UserManagementPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="reports"
              element={
                <ProtectedRoute path="/reports">
                  <ReportsPage />
                </ProtectedRoute>
              }
            />

            <Route
              path="settings"
              element={
                <ProtectedRoute path="/settings">
                  <SettingsPage />
                </ProtectedRoute>
              }
            />

            {/* BuildSense routes */}
            <Route
              path="rate-cards"
              element={
                <ProtectedRoute path="/rate-cards">
                  <RateCardPage />
                </ProtectedRoute>
              }
            />
            <Route
              path="vendors"
              element={
                <ProtectedRoute path="/vendors">
                  <VendorPage />
                </ProtectedRoute>
              }
            />

          </Route>

          {/* Unknown routes */}
          <Route
            path="*"
            element={<Navigate to="/" replace />}
          />

        </Routes>
      </BrowserRouter>
    </AuthProvider>
  );
};

export default App;
