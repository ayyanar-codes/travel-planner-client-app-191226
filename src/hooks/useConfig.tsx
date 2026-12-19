import { createContext, useContext, useEffect, useState } from "react";
import type { ReactNode } from "react";
import { Compass, RefreshCw } from "lucide-react";
import { configSchema } from "../types/schemas";
import type { AppConfig } from "../types/schemas";
import { TravelService } from "../services/travelService";

interface AppContext {
  config: AppConfig;
  service: TravelService;
}
const ConfigContext = createContext<AppContext | null>(null);

export function ConfigProvider({ children }: { children: ReactNode }) {
  const [context, setContext] = useState<AppContext | null>(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 15000);
    let cancelled = false;
    setError("");
    fetch(
      import.meta.env.VITE_APP_CONFIG ||
        `${import.meta.env.BASE_URL}config.json`,
      { cache: "no-store", signal: controller.signal },
    )
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json();
      })
      .then((data) => {
        const result = configSchema.safeParse(data);
        if (!result.success) throw new Error();
        if (!cancelled) {
          document.title = `Roam — ${result.data.app.name}`;
          setContext({
            config: result.data,
            service: new TravelService(result.data),
          });
        }
      })
      .catch(() => {
        if (!cancelled)
          setError(
            "We couldn’t load the app configuration. Please check that your deployment has a valid public config.json file, then try again.",
          );
      })
      .finally(() => clearTimeout(timeout));
    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timeout);
    };
  }, [attempt]);
  if (!context)
    return (
      <div className="startup-state">
        <div className="brand-icon">
          <Compass size={29} />
        </div>
        <h1>{error ? "A little detour" : "Your next adventure awaits"}</h1>
        <p>{error || "Getting everything ready for your journey…"}</p>
        {error ? (
          <button
            className="button primary"
            onClick={() => setAttempt((value) => value + 1)}
          >
            <RefreshCw size={17} /> Try again
          </button>
        ) : (
          <span className="spinner" />
        )}
      </div>
    );
  return (
    <ConfigContext.Provider value={context}>{children}</ConfigContext.Provider>
  );
}

export function useConfig() {
  const context = useContext(ConfigContext);
  if (!context) throw new Error("ConfigProvider is required");
  return context;
}
