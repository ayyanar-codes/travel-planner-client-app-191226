import http from "node:http";
import { randomUUID } from "node:crypto";
import { readFile, writeFile, mkdir, rename } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import path from "node:path";

const fixture = JSON.parse(
  await readFile(new URL("./sample-response.json", import.meta.url), "utf8"),
);
const emptyPreferences = {
  travel_mode: "any",
  departure_preference: "any",
  class_preference: "any",
  budget: null,
  seat_preference: "any",
  other_preferences: "",
};
const defaultStorage = fileURLToPath(
  new URL("./.data/state.json", import.meta.url),
);
const allowedOrigins = new Set([
  "http://localhost:5173",
  "http://127.0.0.1:5173",
  "http://localhost:4173",
  "http://127.0.0.1:4173",
]);

export async function createMockServer({ storagePath = defaultStorage } = {}) {
  let state = { sessions: {}, trips: {}, preferences: {} };
  if (storagePath) {
    try {
      state = JSON.parse(await readFile(storagePath, "utf8"));
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
    }
  }
  // Profile and trip IDs are dictionary keys, never object prototype properties.
  for (const collection of ["sessions", "trips", "preferences"]) {
    state[collection] = Object.assign(Object.create(null), state[collection]);
  }
  let writes = Promise.resolve();
  function persist() {
    if (!storagePath) return Promise.resolve();
    const serialized = JSON.stringify(state, null, 2);
    writes = writes
      .catch(() => {})
      .then(async () => {
        await mkdir(path.dirname(storagePath), { recursive: true });
        await writeFile(`${storagePath}.tmp`, serialized);
        await rename(`${storagePath}.tmp`, storagePath);
      });
    return writes;
  }

  const server = http.createServer(async (req, res) => {
    const origin = req.headers.origin;
    if (origin && !allowedOrigins.has(origin)) {
      res.writeHead(403);
      res.end();
      return;
    }
    if (origin) res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
    res.setHeader("Access-Control-Allow-Methods", "GET, POST, DELETE, OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type");
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Content-Type-Options", "nosniff");
    if (req.method === "OPTIONS") {
      res.writeHead(204);
      res.end();
      return;
    }
    const respond = (status, data) => {
      res.writeHead(status, { "Content-Type": "application/json" });
      res.end(JSON.stringify(data));
    };
    try {
      const url = new URL(req.url, "http://127.0.0.1");
      const route = url.pathname;
      let body = {};
      if (req.method === "POST") {
        let raw = "";
        for await (const chunk of req) {
          raw += chunk;
          if (Buffer.byteLength(raw) > 65536) {
            respond(413, { error: "Request too large" });
            return;
          }
        }
        try {
          body = JSON.parse(raw);
        } catch {
          respond(400, { error: "Invalid JSON" });
          return;
        }
        if (!body || typeof body !== "object" || Array.isArray(body)) {
          respond(400, { error: "Expected an object" });
          return;
        }
      }
      if (req.method === "GET" && route === "/health") {
        respond(200, {
          status: "healthy",
          agent: "travel_booking",
          is_sample: true,
        });
        return;
      }
      if (req.method === "POST" && route === "/sessions") {
        if (typeof body.user_id !== "string" || !body.user_id) {
          respond(422, { error: "user_id required" });
          return;
        }
        const session_id = `sample-session-${randomUUID()}`;
        state.sessions[session_id] = { user_id: body.user_id };
        await persist();
        respond(201, { session_id });
        return;
      }
      if (req.method === "POST" && route === "/trips/plan") {
        const session = state.sessions[body.session_id];
        if (!session) {
          respond(401, { error: "Session not found" });
          return;
        }
        const details = body.trip_details;
        const dateIsValid = (value) =>
          typeof value === "string" &&
          /^\d{4}-\d{2}-\d{2}$/.test(value) &&
          !Number.isNaN(Date.parse(value)) &&
          new Date(`${value}T12:00:00Z`).toISOString().slice(0, 10) === value;
        if (
          !details ||
          typeof details.origin !== "string" ||
          !details.origin.trim() ||
          typeof details.destination !== "string" ||
          !details.destination.trim() ||
          details.origin.trim().toLowerCase() ===
            details.destination.trim().toLowerCase() ||
          !dateIsValid(details.travel_date) ||
          !Number.isInteger(details.travellers) ||
          details.travellers < 1 ||
          (details.return_date &&
            (!dateIsValid(details.return_date) ||
              details.return_date < details.travel_date))
        ) {
          respond(422, { error: "Invalid trip details" });
          return;
        }
        const trip = structuredClone(fixture);
        trip.trip_id = `sample-trip-${randomUUID()}`;
        trip.session_id = body.session_id;
        trip.created_at = new Date().toISOString();
        trip.trip_summary = {
          origin: details.origin.trim(),
          destination: details.destination.trim(),
          travel_date: details.travel_date,
          return_date: details.return_date ?? null,
          travellers: details.travellers,
          travel_mode: details.travel_mode,
        };
        trip.recommendations = trip.recommendations.map((option) => ({
          ...option,
          mode: details.travel_mode === "any" ? "train" : details.travel_mode,
          departure_location: trip.trip_summary.origin,
          arrival_location: trip.trip_summary.destination,
        }));
        trip.itinerary = trip.itinerary.map((step) => ({
          ...step,
          date: details.travel_date,
          ...(step.type === "departure"
            ? { location: trip.trip_summary.origin }
            : step.type === "arrival"
              ? { location: trip.trip_summary.destination }
              : {}),
        }));
        if (details.return_date && details.journey_type === "round_trip")
          trip.itinerary.push({
            date: details.return_date,
            title: "Your journey home",
            type: "return_journey",
            location: trip.trip_summary.destination,
            description: `Sample return journey to ${trip.trip_summary.origin}. Actual return transport details have not been searched or confirmed.`,
          });
        if (state.preferences[session.user_id])
          trip.agent_notes.push(
            "Your saved preference profile is attached to this mock session. No agent inference has been performed.",
          );
        state.trips[trip.trip_id] = { user_id: session.user_id, trip };
        await persist();
        respond(201, trip);
        return;
      }
      if (route === "/preferences") {
        const userId =
          req.method === "POST"
            ? body.user_id
            : url.searchParams.get("user_id");
        if (typeof userId !== "string" || !userId) {
          respond(422, { error: "user_id required" });
          return;
        }
        if (req.method === "GET") {
          respond(200, state.preferences[userId] ?? emptyPreferences);
          return;
        }
        if (req.method === "POST") {
          const preferences = body.preferences;
          if (
            !preferences ||
            typeof preferences !== "object" ||
            Array.isArray(preferences) ||
            (preferences.budget != null &&
              (typeof preferences.budget !== "number" ||
                !Number.isFinite(preferences.budget) ||
                preferences.budget <= 0))
          ) {
            respond(422, { error: "Invalid preferences" });
            return;
          }
          const cleanPreferences = Object.fromEntries(
            Object.keys(emptyPreferences).map((key) => [
              key,
              preferences[key] ?? emptyPreferences[key],
            ]),
          );
          state.preferences[userId] = cleanPreferences;
          await persist();
          respond(200, cleanPreferences);
          return;
        }
      }
      if (route === "/trips" && req.method === "GET") {
        const userId = url.searchParams.get("user_id");
        if (!userId) {
          respond(422, { error: "user_id required" });
          return;
        }
        respond(200, {
          trips: Object.values(state.trips)
            .filter((value) => value.user_id === userId)
            .map((value) => value.trip),
        });
        return;
      }
      const tripMatch = /^\/trips\/([^/]+)(\/selection)?$/.exec(route);
      if (tripMatch) {
        const tripId = decodeURIComponent(tripMatch[1]);
        const saved = state.trips[tripId];
        const userId =
          req.method === "POST"
            ? body.user_id
            : url.searchParams.get("user_id");
        if (!saved || saved.user_id !== userId) {
          respond(404, { error: "Trip not found" });
          return;
        }
        if (req.method === "GET" && !tripMatch[2]) {
          respond(200, saved.trip);
          return;
        }
        if (req.method === "DELETE" && !tripMatch[2]) {
          delete state.trips[tripId];
          await persist();
          res.writeHead(204);
          res.end();
          return;
        }
        if (req.method === "POST" && tripMatch[2]) {
          if (
            !saved.trip.recommendations.some(
              (option) => option.id === body.recommendation_id,
            )
          ) {
            respond(422, { error: "Unknown option" });
            return;
          }
          saved.trip.selected_recommendation_id = body.recommendation_id;
          await persist();
          respond(200, saved.trip);
          return;
        }
      }
      respond(404, { error: "Not found" });
    } catch {
      if (!res.headersSent)
        respond(500, {
          error: "The sample API could not complete this request.",
        });
      else res.end();
    }
  });
  return server;
}

if (
  process.argv[1] &&
  path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  const server = await createMockServer();
  const port = Number(process.env.MOCK_API_PORT || 8001);
  server.listen(port, "127.0.0.1", () => {
    console.log(`Roam sample API: http://localhost:${port}`);
    console.log(
      "DEMO ONLY — illustrative fixtures, no live travel information or AI execution.",
    );
  });
}
