import { z } from "zod";

const endpointSchema = z.object({
  health: z.string().min(1),
  createSession: z.string().min(1),
  generateTrip: z.string().min(1),
  getTrip: z.string().includes("{trip_id}"),
  getHistory: z.string().min(1),
  savePreferences: z.string().min(1),
  getPreferences: z.string().min(1),
  selectRecommendation: z.string().includes("{trip_id}").optional(),
  deleteTrip: z.string().includes("{trip_id}").optional(),
});

export const configSchema = z.object({
  app: z.object({
    name: z.string().min(1),
    title: z.string(),
    version: z.string(),
    environment: z.string(),
  }),
  agent: z.object({
    name: z.string().min(1),
    description: z.string(),
    provider: z.string(),
    model: z.string(),
    enabled: z.boolean(),
  }),
  api: z.object({
    baseUrl: z.string().url(),
    timeout: z.number().positive(),
    headers: z.record(z.string(), z.string()),
    endpoints: endpointSchema,
  }),
  features: z.object({
    tripPlanning: z.boolean(),
    tripHistory: z.boolean(),
    travellerPreferences: z.boolean(),
    travelGuidelines: z.boolean(),
    recommendationComparison: z.boolean(),
    downloadItinerary: z.boolean(),
    mapView: z.boolean(),
  }),
  ui: z.object({
    theme: z.literal("light"),
    showAgentStatus: z.boolean(),
    showExecutionProgress: z.boolean(),
    itemsPerPage: z.number().int().positive().max(100),
  }),
});

export type AppConfig = z.infer<typeof configSchema>;
export type Endpoint = keyof AppConfig["api"]["endpoints"];

export interface TripDetails {
  origin: string;
  destination: string;
  travel_date: string;
  return_date: string | null;
  journey_type: "one_way" | "round_trip";
  travellers: number;
  travel_mode: string;
  budget: number | null;
  currency: string;
  departure_preference: string;
  arrival_preference: string;
  class_preference: string;
  direct_preferred: boolean;
  additional_requirements: string;
  traveller_type: string;
  special_requirements: string;
}

export const preferencesSchema = z.object({
  travel_mode: z.string().default("any"),
  departure_preference: z.string().default("any"),
  class_preference: z.string().default("any"),
  budget: z.number().nonnegative().nullable().default(null),
  seat_preference: z.string().default("any"),
  other_preferences: z.string().default(""),
});
export type Preferences = z.infer<typeof preferencesSchema>;

export const recommendationSchema = z.object({
  id: z.string(),
  name: z.string(),
  operator: z.string().nullish(),
  mode: z.string().nullish(),
  departure_location: z.string().nullish(),
  arrival_location: z.string().nullish(),
  departure: z.string().nullish(),
  arrival: z.string().nullish(),
  duration: z.string().nullish(),
  price: z.union([z.number(), z.string()]).nullish(),
  currency: z.string().nullish(),
  availability: z.string().nullish(),
  reason: z.string().nullish(),
  suitability: z.string().nullish(),
  preferred: z.boolean().optional(),
});
export type Recommendation = z.infer<typeof recommendationSchema>;

export const itineraryStepSchema = z.object({
  time: z.string().nullish(),
  date: z.string().nullish(),
  title: z.string(),
  description: z.string().nullish(),
  location: z.string().nullish(),
  type: z.string().nullish(),
});

export const guidelineSchema = z.object({
  topic: z.string(),
  summary: z.string(),
  details: z.string().nullish(),
  source: z.string().nullish(),
  source_url: z.string().url().nullish(),
});

export const tripSchema = z.object({
  trip_id: z.string().min(1),
  session_id: z.string().optional(),
  status: z.string(),
  trip_summary: z.object({
    origin: z.string(),
    destination: z.string(),
    travel_date: z.string(),
    return_date: z.string().nullish(),
    travellers: z.number().optional(),
    travel_mode: z.string().optional(),
    image: z.string().optional(),
  }),
  recommendations: z.array(recommendationSchema).default([]),
  itinerary: z.array(itineraryStepSchema).default([]),
  travel_guidelines: z.array(guidelineSchema).default([]),
  agent_notes: z.array(z.string()).default([]),
  execution_updates: z
    .array(
      z.object({
        message: z.string(),
        status: z.string().optional(),
        timestamp: z.string().optional(),
      }),
    )
    .default([]),
  selected_recommendation_id: z.string().nullish(),
  created_at: z.string().optional(),
  is_sample: z.boolean().optional(),
});
export type Trip = z.infer<typeof tripSchema>;
export const historySchema = z.union([
  z.array(tripSchema),
  z.object({ trips: z.array(tripSchema) }).transform((value) => value.trips),
]);

export const sessionSchema = z.object({ session_id: z.string().min(1) });
export const healthSchema = z.object({
  status: z.string(),
  agent: z.string().optional(),
});

export const emptyPreferences: Preferences = {
  travel_mode: "any",
  departure_preference: "any",
  class_preference: "any",
  budget: null,
  seat_preference: "any",
  other_preferences: "",
};

export function validateTrip(details: TripDetails): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!details.origin.trim()) errors.origin = "Enter your starting city.";
  if (!details.destination.trim())
    errors.destination = "Enter your destination.";
  if (
    details.origin.trim() &&
    details.origin.trim().toLocaleLowerCase() ===
      details.destination.trim().toLocaleLowerCase()
  )
    errors.destination = "Choose a destination different from your origin.";
  const validDate = (value: string) =>
    /^\d{4}-\d{2}-\d{2}$/.test(value) &&
    !Number.isNaN(Date.parse(value)) &&
    new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value;
  if (!validDate(details.travel_date))
    errors.travel_date = "Choose a valid departure date.";
  if (!Number.isInteger(details.travellers) || details.travellers < 1)
    errors.travellers = "Add at least one traveller.";
  if (
    details.journey_type === "round_trip" &&
    details.return_date &&
    (!validDate(details.return_date) ||
      details.return_date < details.travel_date)
  )
    errors.return_date = "Return date must be on or after departure.";
  if (
    details.budget !== null &&
    (!Number.isFinite(details.budget) || details.budget <= 0)
  )
    errors.budget = "Enter a budget greater than zero.";
  return errors;
}
