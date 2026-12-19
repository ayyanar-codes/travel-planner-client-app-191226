import { useCallback, useEffect, useState } from "react";
import { NavLink, Outlet, Link, useLocation } from "react-router-dom";
import {
  ArrowDownLeft,
  ArrowUpRight,
  ChevronDown,
  CircleHelp,
  Compass,
  Globe2,
  Heart,
  LayoutDashboard,
  Map,
  Menu,
  Plus,
  RefreshCw,
  Settings2,
  Sparkles,
  X,
} from "lucide-react";
import { useConfig } from "../hooks/useConfig";
import { Modal } from "./ui";

export function Layout() {
  const { config, service } = useConfig();
  const [health, setHealth] = useState<
    "checking" | "online" | "offline" | "disabled"
  >("checking");
  const [menuOpen, setMenuOpen] = useState(false);
  const [helpOpen, setHelpOpen] = useState(false);
  const location = useLocation();
  const checkHealth = useCallback(async () => {
    if (!config.agent.enabled) {
      setHealth("disabled");
      return;
    }
    setHealth("checking");
    try {
      const result = await service.health();
      setHealth(
        ["healthy", "ok", "online"].includes(result.status.toLowerCase())
          ? "online"
          : "offline",
      );
    } catch {
      setHealth("offline");
    }
  }, [service, config.agent.enabled]);
  useEffect(() => {
    void checkHealth();
  }, [checkHealth]);
  useEffect(() => {
    setMenuOpen(false);
    window.scrollTo(0, 0);
  }, [location.pathname]);
  useEffect(() => {
    if (!menuOpen) return;
    const listener = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", listener);
    return () => document.removeEventListener("keydown", listener);
  }, [menuOpen]);

  const nav = [
    {
      to: "/",
      label: "Plan a Trip",
      icon: Plus,
      show: config.features.tripPlanning,
    },
    {
      to: "/trips",
      label: "My Trips",
      icon: Map,
      show: config.features.tripHistory,
    },
    {
      to: "/preferences",
      label: "My Preferences",
      icon: Settings2,
      show: config.features.travellerPreferences,
    },
    { to: "/about", label: "About Roam", icon: CircleHelp, show: true },
  ];
  return (
    <div className="app-layout">
      {menuOpen && (
        <button
          className="sidebar-scrim"
          aria-label="Close navigation"
          onClick={() => setMenuOpen(false)}
        />
      )}
      <aside
        id="workspace-navigation"
        className={`sidebar ${menuOpen ? "is-open" : ""}`}
        aria-label="Main navigation"
      >
        <Link to="/" className="brand" aria-label="Roam AI Travel Planner home">
          <span className="brand-icon">
            <Compass size={26} strokeWidth={1.7} />
          </span>
          <span>
            roam<span className="brand-dot">.</span>
            <small>{config.app.name}</small>
          </span>
        </Link>
        <div className="sidebar-section-label">YOUR WORKSPACE</div>
        <nav>
          {nav
            .filter((item) => item.show)
            .map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.to === "/"}
                className={({ isActive }) =>
                  `nav-item ${isActive ? "active" : ""}`
                }
              >
                <item.icon size={19} strokeWidth={1.7} />
                <span>{item.label}</span>
                {item.to === "/" && <span className="nav-new">NEW</span>}
              </NavLink>
            ))}
        </nav>
        <div className="sidebar-divider" />
        <div className="sidebar-mini">
          <Globe2 size={16} />
          <span>A world of possibilities.</span>
        </div>
        <div className="sidebar-bottom">
          <div className="sidebar-help">
            <div className="help-illustration">
              <Globe2 size={42} strokeWidth={1.1} />
              <Sparkles size={16} />
              <span className="orbit-dot" />
            </div>
            <h3>
              Your kind of journey.
              <br />A little more effortless.
            </h3>
            <p>
              A thoughtful travel companion,
              <br />
              every step of the way.
            </p>
            <button onClick={() => setHelpOpen(true)}>
              Meet your travel planner <ArrowUpRight size={15} />
            </button>
          </div>
          <div className="sidebar-footer">
            <span className="mini-logo">
              <Compass size={13} /> Roam with intention.
            </span>
            <small>
              © {new Date().getFullYear()} Roam · v{config.app.version}
            </small>
          </div>
        </div>
      </aside>
      <div className="app-main">
        <header className="topbar">
          <div className="topbar-left">
            <button
              className="icon-button menu-toggle"
              aria-label="Open navigation"
              aria-controls="workspace-navigation"
              aria-expanded={menuOpen}
              onClick={() => setMenuOpen((value) => !value)}
            >
              {menuOpen ? <X size={21} /> : <Menu size={21} />}
            </button>
            <LayoutDashboard size={16} />
            <span>Your intelligent travel planning assistant</span>
          </div>
          <div className="topbar-actions">
            {config.ui.showAgentStatus && (
              <button
                onClick={checkHealth}
                title="Check agent connection"
                className={`agent-status ${health}`}
              >
                <span className="status-dot" />
                {health === "online"
                  ? config.app.environment === "demo"
                    ? "Demo API connected"
                    : "Agent connected"
                  : health === "checking"
                    ? "Connecting…"
                    : health === "disabled"
                      ? "Agent disabled"
                      : "Agent offline"}
                {health === "offline" && <RefreshCw size={12} />}
              </button>
            )}
            <button
              className="icon-button help-button"
              aria-label="How Roam works"
              onClick={() => setHelpOpen(true)}
            >
              <CircleHelp size={19} />
            </button>
            <div className="topbar-divider" />
            <Link
              to={
                config.features.travellerPreferences ? "/preferences" : "/about"
              }
              className="profile"
            >
              <span className="avatar">T</span>
              <span className="profile-name">Traveller</span>
              <ChevronDown size={14} />
            </Link>
          </div>
        </header>
        <main id="main-content">
          <Outlet />
        </main>
        <footer className="page-footer">
          <span>Thoughtfully planned. Unforgettable journeys.</span>
          <span>
            Made for the explorer in you <Heart size={12} />
          </span>
        </footer>
      </div>
      {helpOpen && (
        <Modal
          title="A little guidance for your getaway"
          onClose={() => setHelpOpen(false)}
        >
          <div className="help-steps">
            {[
              {
                icon: Compass,
                title: "Make it your own",
                text: "Choose your route, dates and the little things that make a journey feel like you.",
              },
              {
                icon: Sparkles,
                title: "Let your planner do the searching",
                text: "Your travel service reviews your requirements and returns a structured plan. You’ll see a loading indicator while it works.",
              },
              {
                icon: ArrowDownLeft,
                title: "Explore, compare, and go",
                text: "Compare returned options, explore your itinerary, and keep the travel guidelines close at hand.",
              },
            ].map((step, index) => (
              <div key={step.title}>
                <span className="help-step-icon">
                  <step.icon size={21} />
                </span>
                <div>
                  <small>0{index + 1}</small>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </div>
              </div>
            ))}
          </div>
          {config.app.environment === "demo" && (
            <div className="sample-notice">
              You’re using a local sample API. Its example responses are for
              exploring the interface and aren’t live travel information.
            </div>
          )}
          <button
            className="button primary full-width"
            onClick={() => setHelpOpen(false)}
          >
            Let’s get exploring <ArrowUpRight size={17} />
          </button>
        </Modal>
      )}
    </div>
  );
}
