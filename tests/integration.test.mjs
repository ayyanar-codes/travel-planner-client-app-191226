import test, { after, before } from "node:test";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { readFile } from "node:fs/promises";
import { createMockServer } from "../mock/server.mjs";

const compiled = await build({
  entryPoints: [
    "src/types/schemas.ts",
    "src/services/apiClient.ts",
    "src/services/travelService.ts",
  ],
  bundle: true,
  outdir: "unused",
  write: false,
  format: "esm",
  platform: "node",
});
const modules = await Promise.all(
  compiled.outputFiles.map(
    (file) =>
      import(
        `data:text/javascript;base64,${Buffer.from(file.text).toString("base64")}`
      ),
  ),
);
const { configSchema, tripSchema, validateTrip } = modules.find(
  (value) => value.validateTrip,
);
const { ApiClient, ApiError } = modules.find((value) => value.ApiClient);
const { TravelService } = modules.find((value) => value.TravelService);
const baseConfig = JSON.parse(
  await readFile(
    new URL("../public/config.demo.json", import.meta.url),
    "utf8",
  ),
);
const sampleRequest = JSON.parse(
  await readFile(
    new URL("../mock/sample-request.json", import.meta.url),
    "utf8",
  ),
);
let server, config, client;
const request = async (path, method = "GET", data) => {
  const response = await fetch(`${config.api.baseUrl}${path}`, {
    method,
    headers: { "Content-Type": "application/json" },
    ...(data ? { body: JSON.stringify(data) } : {}),
  });
  return {
    status: response.status,
    body: response.status === 204 ? null : await response.json(),
  };
};
before(async () => {
  server = await createMockServer({ storagePath: null });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  config = {
    ...baseConfig,
    api: {
      ...baseConfig.api,
      baseUrl: `http://127.0.0.1:${server.address().port}`,
    },
  };
  client = new ApiClient(config);
});
after(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
});

test("configuration rejects incomplete and misconfigured deployments", () => {
  assert.equal(configSchema.safeParse(baseConfig).success, true);
  assert.equal(configSchema.safeParse({}).success, false);
  assert.equal(
    configSchema.safeParse({
      ...baseConfig,
      api: { ...baseConfig.api, baseUrl: "not-a-url" },
    }).success,
    false,
  );
  assert.equal(
    configSchema.safeParse({
      ...baseConfig,
      ui: { ...baseConfig.ui, itemsPerPage: 0 },
    }).success,
    false,
  );
});

test("journey validation rejects invalid routes, dates, budgets, and traveller counts", () => {
  const details = sampleRequest.trip_details;
  assert.deepEqual(validateTrip(details), {});
  assert.ok(validateTrip({ ...details, origin: "  ", destination: "" }).origin);
  assert.ok(
    validateTrip({ ...details, origin: " CHENNAI ", destination: "chennai" })
      .destination,
  );
  assert.ok(
    validateTrip({ ...details, travel_date: "2027-02-30" }).travel_date,
  );
  assert.ok(validateTrip({ ...details, travel_date: "" }).travel_date);
  assert.ok(validateTrip({ ...details, travellers: 0 }).travellers);
  assert.ok(validateTrip({ ...details, travellers: 1.5 }).travellers);
  assert.ok(validateTrip({ ...details, budget: -100 }).budget);
  assert.ok(
    validateTrip({
      ...details,
      journey_type: "round_trip",
      return_date: "2027-01-19",
    }).return_date,
  );
  assert.deepEqual(
    validateTrip({
      ...details,
      journey_type: "round_trip",
      return_date: "2027-01-20",
    }),
    {},
  );
});

test("session, preferences, generation, retrieval, selection and deletion work through the API", async () => {
  const profile = `test-user-${Date.now()}`;
  const session = await request("/sessions", "POST", { user_id: profile });
  assert.equal(session.status, 201);
  const preferences = {
    travel_mode: "train",
    departure_preference: "morning",
    class_preference: "first_ac",
    budget: 3000,
    seat_preference: "window",
    other_preferences: "A quieter carriage",
  };
  assert.equal(
    (await request("/preferences", "POST", { user_id: profile, preferences }))
      .status,
    200,
  );
  assert.deepEqual(
    (await request(`/preferences?user_id=${profile}`)).body,
    preferences,
  );
  const generated = await request("/trips/plan", "POST", {
    ...sampleRequest,
    session_id: session.body.session_id,
  });
  assert.equal(generated.status, 201);
  const trip = tripSchema.parse(generated.body);
  assert.equal(trip.is_sample, true);
  assert.equal(trip.session_id, session.body.session_id);
  assert.equal(trip.trip_summary.origin, "Chennai");
  assert.equal(trip.recommendations.length, 3);
  assert.equal(trip.recommendations[0].price, null);
  assert.match(trip.agent_notes.join(" "), /saved preference profile/);
  const history = await request(`/trips?user_id=${profile}`);
  assert.equal(history.body.trips.length, 1);
  assert.equal(
    (await request(`/trips/${trip.trip_id}?user_id=${profile}`)).body.trip_id,
    trip.trip_id,
  );
  assert.equal(
    (await request(`/trips/${trip.trip_id}?user_id=another-user`)).status,
    404,
  );
  const chosen = await request(`/trips/${trip.trip_id}/selection`, "POST", {
    user_id: profile,
    recommendation_id: trip.recommendations[0].id,
  });
  assert.equal(
    chosen.body.selected_recommendation_id,
    trip.recommendations[0].id,
  );
  assert.equal(
    (
      await request(`/trips/${trip.trip_id}/selection`, "POST", {
        user_id: profile,
        recommendation_id: "unknown",
      })
    ).status,
    422,
  );
  assert.equal(
    (await request(`/trips/${trip.trip_id}?user_id=${profile}`, "DELETE"))
      .status,
    204,
  );
  assert.deepEqual((await request(`/trips?user_id=${profile}`)).body.trips, []);
});

test("mock API rejects missing sessions and invalid inputs", async () => {
  assert.equal(
    (await request("/trips/plan", "POST", sampleRequest)).status,
    401,
  );
  const session = await request("/sessions", "POST", {
    user_id: "validation-user",
  });
  assert.equal(
    (
      await request("/trips/plan", "POST", {
        session_id: session.body.session_id,
        trip_details: { ...sampleRequest.trip_details, travellers: 0 },
      })
    ).status,
    422,
  );
  assert.equal(
    (
      await request("/preferences", "POST", {
        user_id: "validation-user",
        preferences: { budget: -1 },
      })
    ).status,
    422,
  );
});

test("API client keeps endpoints configurable and turns HTTP failures into safe errors", async () => {
  const result = await client.request("health");
  assert.equal(result.status, "healthy");
  await assert.rejects(
    client.request("getTrip", { params: { trip_id: "missing" } }),
    (error) =>
      error instanceof ApiError &&
      error.status === 404 &&
      !error.message.includes("stack"),
  );
  await assert.rejects(
    client.request("health", { schema: tripSchema }),
    /incomplete or unexpected information/,
  );
});

test("API client handles unexpected JSON, timeouts, and network errors", async () => {
  const original = globalThis.fetch;
  try {
    globalThis.fetch = async () => new Response("not json", { status: 200 });
    await assert.rejects(client.request("health"), /unexpected response/);
    globalThis.fetch = async () => {
      throw new TypeError("internal stack containing a secret");
    };
    await assert.rejects(
      client.request("health"),
      (error) =>
        error instanceof ApiError &&
        /couldn’t connect/.test(error.message) &&
        !error.message.includes("secret"),
    );
    globalThis.fetch = (_url, options) =>
      new Promise((_resolve, reject) =>
        options.signal.addEventListener("abort", () =>
          reject(new Error("aborted")),
        ),
      );
    const quickClient = new ApiClient({
      ...config,
      api: { ...config.api, timeout: 15 },
    });
    await assert.rejects(quickClient.request("health"), /timed out/);
  } finally {
    globalThis.fetch = original;
  }
});

test("service reuses one session for related requests and persists user preferences on the backend", async () => {
  const storage = () => {
    const data = new Map();
    return {
      getItem: (key) => data.get(key) ?? null,
      setItem: (key, value) => data.set(key, value),
      removeItem: (key) => data.delete(key),
    };
  };
  globalThis.localStorage = storage();
  globalThis.sessionStorage = storage();
  const service = new TravelService(config);
  const [first, second] = await Promise.all([
    service.session(),
    service.session(),
  ]);
  assert.equal(first, second);
  const preferences = {
    travel_mode: "flight",
    departure_preference: "evening",
    class_preference: "economy",
    budget: 7000,
    seat_preference: "aisle",
    other_preferences: "Direct journeys",
  };
  await service.savePreferences(preferences);
  assert.deepEqual(await service.getPreferences(), preferences);
  const trip = await service.generateTrip(sampleRequest.trip_details);
  assert.equal(trip.session_id, first);
  assert.ok(
    (await service.getHistory()).some(
      (saved) => saved.trip_id === trip.trip_id,
    ),
  );
  const secondService = new TravelService(config);
  assert.equal(secondService.userId, service.userId);
  assert.equal(await secondService.session(), first);
});

test("round trips retain the return journey supplied by the backend", async () => {
  const session = await request("/sessions", "POST", {
    user_id: "round-trip-user",
  });
  const response = await request("/trips/plan", "POST", {
    session_id: session.body.session_id,
    trip_details: {
      ...sampleRequest.trip_details,
      journey_type: "round_trip",
      return_date: "2027-01-24",
    },
  });
  assert.equal(response.status, 201);
  assert.equal(response.body.trip_summary.return_date, "2027-01-24");
  assert.equal(response.body.itinerary.at(-1).type, "return_journey");
});
