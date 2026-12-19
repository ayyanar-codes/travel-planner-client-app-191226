import { Component } from "react";
import type { ErrorInfo, ReactNode } from "react";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Compass } from "lucide-react";
import { ConfigProvider } from "./hooks/useConfig";
import { Layout } from "./components/Layout";
import { EmptyState } from "./components/ui";
import { TripPlanner } from "./pages/TripPlanner";
import { TripResults } from "./pages/TripResults";
import { MyTrips } from "./pages/MyTrips";
import { MyPreferences } from "./pages/MyPreferences";
import { About } from "./pages/About";

class ErrorBoundary extends Component<
  { children: ReactNode },
  { failed: boolean }
> {
  state = { failed: false };
  static getDerivedStateFromError() {
    return { failed: true };
  }
  componentDidCatch(_error: Error, _info: ErrorInfo) {
    /* Never expose internal errors in the interface. */
  }
  render() {
    if (this.state.failed)
      return (
        <div className="startup-state">
          <span className="brand-icon">
            <Compass size={28} />
          </span>
          <h1>A little detour</h1>
          <p>
            We couldn’t display this page. Please reload to get your journey
            back on track.
          </p>
          <button
            className="button primary"
            onClick={() => window.location.reload()}
          >
            Reload the app
          </button>
        </div>
      );
    return this.props.children;
  }
}

export default function App() {
  return (
    <ErrorBoundary>
      <ConfigProvider>
        <BrowserRouter>
          <a href="#main-content" className="skip-link">
            Skip to content
          </a>
          <Routes>
            <Route element={<Layout />}>
              <Route index element={<TripPlanner />} />
              <Route path="trips" element={<MyTrips />} />
              <Route path="trips/:tripId/*" element={<TripResults />} />
              <Route path="preferences" element={<MyPreferences />} />
              <Route path="about" element={<About />} />
              <Route
                path="*"
                element={
                  <EmptyState
                    icon={<Compass size={32} />}
                    title="A little off the beaten path"
                    description="This page doesn’t exist, but your next adventure is still waiting."
                    action="Back to planning"
                  />
                }
              />
            </Route>
          </Routes>
        </BrowserRouter>
      </ConfigProvider>
    </ErrorBoundary>
  );
}
