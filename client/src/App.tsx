import { Switch, Route, Router, Redirect } from "wouter";
import { useHashLocation } from "wouter/use-hash-location";
import { QueryClientProvider } from "@tanstack/react-query";
import { queryClient } from "./lib/queryClient";
import { Toaster } from "@/components/ui/toaster";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { AircraftProvider } from "@/context/AircraftContext";

import LoginPage from "./pages/LoginPage";
import LandingPage from "./pages/LandingPage";
import NotFound from "./pages/not-found";
import AppShell from "./pages/AppShell";
import AdminLoginPage from "./pages/AdminLoginPage";
import AdminPanelPage from "./pages/AdminPanelPage";

function ProtectedRoute({ component: Component }: { component: React.ComponentType }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return <div style={{ background: "#0d1117", minHeight: "100vh" }} />;
  if (!user) return <Redirect to="/" />;
  if (user.accessStatus === "suspended" && user.role !== "admin") return <Redirect to="/" />;
  return <Component />;
}

function AdminRoute({ component: Component }: { component: React.ComponentType }) {
  const { user, isLoading } = useAuth();
  if (isLoading) return <div style={{ background: "#0d1117", minHeight: "100vh" }} />;
  if (!user || user.role !== "admin") return <Redirect to="/admin" />;
  return <Component />;
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <Router hook={useHashLocation}>
        <AuthProvider>
          <AircraftProvider>
          <Switch>
            {/* Public routes */}
            <Route path="/" component={LoginPage} />
            <Route path="/admin" component={AdminLoginPage} />
            <Route path="/admin/panel">
              {() => <AdminRoute component={AdminPanelPage} />}
            </Route>
            <Route path="/home" component={LandingPage} />

            {/* Protected routes */}
            <Route path="/dashboard">
              {() => <ProtectedRoute component={AppShell} />}
            </Route>
            {/* Legacy v1 routes → unified v2 workspace */}
            <Route path="/diagnostics">{() => <Redirect to="/dashboard" />}</Route>
            <Route path="/troubleshooter">{() => <Redirect to="/dashboard" />}</Route>
            <Route path="/logbook">{() => <Redirect to="/dashboard" />}</Route>
            <Route path="/pricing">{() => <Redirect to="/dashboard" />}</Route>
            <Route path="/design-system">{() => <Redirect to="/dashboard" />}</Route>

            <Route component={NotFound} />
          </Switch>
          <Toaster />
          </AircraftProvider>
        </AuthProvider>
      </Router>
    </QueryClientProvider>
  );
}
