import { z } from "zod";
import { ApiClient, ApiError } from "./apiClient";
import {
  healthSchema,
  historySchema,
  preferencesSchema,
  sessionSchema,
  tripSchema,
} from "../types/schemas";
import type { AppConfig, Preferences, TripDetails } from "../types/schemas";

export class TravelService {
  readonly client: ApiClient;
  private sessionPromise: Promise<string> | null = null;
  private readonly storageKey: string;
  readonly userId: string;

  constructor(readonly config: AppConfig) {
    this.client = new ApiClient(config);
    this.storageKey = `roam:${config.api.baseUrl}:${config.agent.name}`;
    let userId: string | null = null;
    try {
      userId = localStorage.getItem("roam:profile");
    } catch {
      /* Private browsing may disable storage. */
    }
    this.userId = userId ?? `traveller-${crypto.randomUUID()}`;
    try {
      localStorage.setItem("roam:profile", this.userId);
    } catch {
      /* The in-memory profile still works. */
    }
  }

  health = () => this.client.request("health", { schema: healthSchema });

  async session(): Promise<string> {
    if (!this.config.agent.enabled)
      throw new ApiError(
        "Trip planning is currently disabled. Please try again when your travel agent is available.",
      );
    try {
      const saved = sessionStorage.getItem(this.storageKey);
      if (saved) return saved;
    } catch {
      /* Fall back to memory. */
    }
    if (!this.sessionPromise) {
      this.sessionPromise = this.client
        .request("createSession", {
          method: "POST",
          body: { user_id: this.userId, agent_name: this.config.agent.name },
          schema: sessionSchema,
        })
        .then((value) => {
          try {
            sessionStorage.setItem(this.storageKey, value.session_id);
          } catch {
            /* Keep the promise in memory. */
          }
          return value.session_id;
        })
        .catch(() => {
          this.sessionPromise = null;
          throw new ApiError(
            "We couldn’t start your planning session. Check that the travel service is available and try again.",
          );
        });
    }
    return this.sessionPromise;
  }

  async generateTrip(trip_details: TripDetails) {
    const session_id = await this.session();
    try {
      const trip = await this.client.request("generateTrip", {
        method: "POST",
        body: { session_id, trip_details },
        schema: tripSchema,
      });
      if (trip.session_id) {
        this.sessionPromise = Promise.resolve(trip.session_id);
        try {
          sessionStorage.setItem(this.storageKey, trip.session_id);
        } catch {
          /* Session stays in memory. */
        }
      }
      return trip;
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        this.sessionPromise = null;
        try {
          sessionStorage.removeItem(this.storageKey);
        } catch {
          /* No stored session. */
        }
      }
      throw error;
    }
  }

  getTrip = (tripId: string) =>
    this.client.request("getTrip", {
      params: { trip_id: tripId },
      query: { user_id: this.userId },
      schema: tripSchema,
    });
  getHistory = () =>
    this.client.request("getHistory", {
      query: { user_id: this.userId },
      schema: historySchema,
    });
  getPreferences = () =>
    this.client.request("getPreferences", {
      query: { user_id: this.userId },
      schema: z.union([
        z
          .object({ preferences: preferencesSchema })
          .transform((value) => value.preferences),
        preferencesSchema,
      ]),
    });
  savePreferences = (preferences: Preferences) =>
    this.client.request("savePreferences", {
      method: "POST",
      body: { user_id: this.userId, preferences },
    });
  selectRecommendation = (tripId: string, recommendationId: string) =>
    this.client.request("selectRecommendation", {
      method: "POST",
      params: { trip_id: tripId },
      body: { user_id: this.userId, recommendation_id: recommendationId },
      schema: tripSchema,
    });
  deleteTrip = (tripId: string) =>
    this.client.request("deleteTrip", {
      method: "DELETE",
      params: { trip_id: tripId },
      query: { user_id: this.userId },
    });
}
