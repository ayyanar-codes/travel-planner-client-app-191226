import test, { before, after, beforeEach, afterEach } from "node:test";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { JSDOM } from "jsdom";
import { build } from "esbuild";
import { createMockServer } from "../mock/server.mjs";

const dom = new JSDOM("<!doctype html><html><body></body></html>", {
  url: "http://localhost:5173/",
  pretendToBeVisual: true,
});
globalThis.window = dom.window;
globalThis.document = dom.window.document;
Object.defineProperty(globalThis, "navigator", {
  value: dom.window.navigator,
  configurable: true,
});
globalThis.HTMLElement = dom.window.HTMLElement;
globalThis.Node = dom.window.Node;
globalThis.Event = dom.window.Event;
globalThis.MouseEvent = dom.window.MouseEvent;
globalThis.MutationObserver = dom.window.MutationObserver;
globalThis.getComputedStyle = dom.window.getComputedStyle;
globalThis.localStorage = dom.window.localStorage;
globalThis.sessionStorage = dom.window.sessionStorage;
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.requestAnimationFrame = window.requestAnimationFrame.bind(window);
globalThis.cancelAnimationFrame = window.cancelAnimationFrame.bind(window);
window.scrollTo = () => {};
HTMLElement.prototype.scrollIntoView = () => {};

const { default: React } = await import("react");
const { render, screen, waitFor, fireEvent, cleanup, within, configure } =
  await import("@testing-library/react");
configure({
  getElementError: (message, container) =>
    new Error(message + "\nPage text: " + container.textContent?.slice(-3000)),
});
const { default: userEvent } = await import("@testing-library/user-event");
await build({
  entryPoints: ["src/App.tsx"],
  bundle: true,
  platform: "node",
  format: "esm",
  jsx: "automatic",
  packages: "external",
  define: {
    "import.meta.env.VITE_APP_CONFIG": '"/config.test.json"',
    "import.meta.env.BASE_URL": '"/"',
  },
  outfile: "node_modules/.cache/roam-tests/app.mjs",
  logLevel: "silent",
});
const { default: App } =
  await import("../node_modules/.cache/roam-tests/app.mjs");
const baseConfig = JSON.parse(
  await readFile(
    new URL("../public/config.demo.json", import.meta.url),
    "utf8",
  ),
);
const originalFetch = globalThis.fetch;
let server, config, user;

before(async () => {
  server = await createMockServer({ storagePath: null });
  await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
  baseConfig.api.baseUrl = `http://127.0.0.1:${server.address().port}`;
});
beforeEach(() => {
  cleanup();
  config = structuredClone(baseConfig);
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState({}, "", "/");
  globalThis.fetch = (input, options) =>
    String(input).includes("/config.test.json")
      ? Promise.resolve(new Response(JSON.stringify(config), { status: 200 }))
      : originalFetch(input, options);
  user = userEvent.setup({ document });
});
afterEach(() => {
  cleanup();
  globalThis.fetch = originalFetch;
});
after(async () => {
  server.closeAllConnections();
  await new Promise((resolve) => server.close(resolve));
  dom.window.close();
});

async function renderReady() {
  render(React.createElement(App));
  await screen.findByRole("heading", { name: /Good journeys start here/ });
  await screen.findByRole("button", { name: "Demo API connected" });
}

async function generatePlan() {
  fireEvent.change(screen.getByRole("textbox", { name: "From" }), {
    target: { value: "Chennai" },
  });
  fireEvent.change(screen.getByRole("textbox", { name: "To" }), {
    target: { value: "Bangalore" },
  });
  fireEvent.change(screen.getByLabelText("Departure date"), {
    target: { value: "2027-01-20" },
  });
  await user.click(screen.getByRole("button", { name: "Train", exact: true }));
  await user.click(
    screen.getByRole("button", { name: "Generate My Travel Plan" }),
  );
  await screen.findByRole("heading", { name: /Chennai.*Bangalore/ });
}

test("trip form validates fields, swaps cities, and exposes optional controls", async () => {
  await renderReady();
  await user.click(
    screen.getByRole("button", { name: "Generate My Travel Plan" }),
  );
  assert.ok(screen.getByText("Enter your starting city."));
  assert.ok(screen.getByText("Enter your destination."));
  assert.ok(screen.getByText("Choose a valid departure date."));
  await waitFor(() =>
    assert.equal(
      document.activeElement,
      screen.getByRole("textbox", { name: "From" }),
    ),
  );
  fireEvent.change(screen.getByRole("textbox", { name: "From" }), {
    target: { value: "Chennai" },
  });
  fireEvent.change(screen.getByRole("textbox", { name: "To" }), {
    target: { value: "Bangalore" },
  });
  await user.click(
    screen.getByRole("button", { name: "Swap origin and destination" }),
  );
  assert.equal(
    screen.getByRole("textbox", { name: "From" }).value,
    "Bangalore",
  );
  assert.equal(screen.getByRole("textbox", { name: "To" }).value, "Chennai");
  await user.click(
    screen.getByRole("button", { name: "Round trip", exact: true }),
  );
  assert.ok(screen.getByLabelText("Return date"));
  await user.click(screen.getByRole("button", { name: /Make it more you/ }));
  assert.ok(screen.getByLabelText("Budget per person (₹)"));
  assert.ok(screen.getByLabelText("Special requirements"));
  assert.ok(screen.getByLabelText("Who’s coming along?"));
});

test("a generated trip supports comparison, saved selection, itinerary, guidelines and history", async () => {
  await renderReady();
  await generatePlan();
  assert.ok(screen.getByText("Sample travel plan."));
  assert.equal(screen.getAllByText("Price not provided").length, 3);
  const choices = screen.getAllByRole("checkbox", { name: "Compare" });
  await user.click(choices[0]);
  await user.click(choices[1]);
  await user.click(screen.getByRole("button", { name: "Compare (2)" }));
  const comparison = screen.getByRole("dialog");
  assert.ok(within(comparison).getByRole("table"));
  assert.ok(within(comparison).getByText("Sample morning service"));
  await user.click(
    within(comparison).getAllByRole("button", { name: "Choose option" })[0],
  );
  await within(comparison).findByRole("button", { name: /Selected/ });
  await user.click(
    within(comparison).getByRole("button", { name: "Close dialog" }),
  );
  await user.click(
    screen.getByRole("link", { name: "Itinerary", exact: true }),
  );
  await screen.findByRole("heading", {
    name: "Your journey, beautifully mapped out",
  });
  assert.ok(screen.getByRole("heading", { name: "Your next chapter begins" }));
  await user.click(
    screen.getByRole("link", { name: "Travel guidelines", exact: true }),
  );
  await screen.findByRole("heading", { name: "Travel a little more prepared" });
  assert.match(window.location.pathname, /\/guidelines$/);
  assert.ok(!window.location.pathname.includes("itinerary/guidelines"));
  await user.click(
    screen.getByRole("button", { name: /Luggage · sample guidance/ }),
  );
  assert.ok(
    screen.getByText(
      "Source: Local development fixture — not an operator policy",
    ),
  );
  await user.click(
    screen.getByRole("link", { name: "Itinerary", exact: true }),
  );
  await screen.findByRole("heading", {
    name: "Your journey, beautifully mapped out",
  });
  assert.ok(!window.location.pathname.includes("guidelines/itinerary"));
  await user.click(screen.getByRole("link", { name: "My Trips", exact: true }));
  await screen.findByRole("link", { name: "Open travel plan" });
  assert.ok(screen.getByText("Sample morning service"));
  fireEvent.change(
    screen.getByRole("textbox", { name: "Search trips by city" }),
    { target: { value: "unknown destination" } },
  );
  await screen.findByRole("heading", { name: "No journeys found" });
  fireEvent.change(
    screen.getByRole("textbox", { name: "Search trips by city" }),
    { target: { value: "" } },
  );
  await user.click(screen.getByRole("link", { name: "Open travel plan" }));
  await screen.findByRole("heading", { name: /Chennai.*Bangalore/ });
  await screen.findByRole("button", { name: "Selected" });
});

test("preferences save to the backend and initialize a new trip", async () => {
  await renderReady();
  await user.click(
    screen.getByRole("link", { name: "My Preferences", exact: true }),
  );
  await screen.findByRole("button", { name: "Save my preferences" });
  await user.click(screen.getByRole("button", { name: "Train", exact: true }));
  await user.selectOptions(
    screen.getByRole("combobox", { name: "Preferred departure time" }),
    "morning",
  );
  await user.selectOptions(
    screen.getByRole("combobox", { name: "Preferred travel class" }),
    "first_ac",
  );
  await user.selectOptions(
    screen.getByRole("combobox", { name: "Preferred seat" }),
    "window",
  );
  fireEvent.change(
    screen.getByRole("spinbutton", { name: "Usual budget per person (₹)" }),
    { target: { value: "4500" } },
  );
  fireEvent.change(screen.getByRole("textbox", { name: "The little extras" }), {
    target: { value: "Quiet carriages" },
  });
  await user.click(screen.getByRole("button", { name: "Save my preferences" }));
  await screen.findByRole("button", { name: "Preferences saved" });
  await user.click(screen.getByRole("link", { name: "Plan a Trip NEW" }));
  await screen.findByRole("heading", { name: /Good journeys start here/ });
  await waitFor(() =>
    assert.equal(
      screen
        .getByRole("button", { name: "Train", exact: true })
        .getAttribute("aria-pressed"),
      "true",
    ),
  );
  await user.click(screen.getByRole("button", { name: /Make it more you/ }));
  assert.equal(
    screen.getByRole("spinbutton", { name: "Budget per person (₹)" }).value,
    "4500",
  );
  assert.equal(
    screen.getByRole("combobox", { name: "Preferred departure" }).value,
    "morning",
  );
  assert.equal(
    screen.getByRole("combobox", { name: "Travel class" }).value,
    "first_ac",
  );
});

test("configuration feature flags guard navigation and direct routes", async () => {
  config.features.tripPlanning = false;
  config.features.tripHistory = false;
  config.features.travellerPreferences = false;
  render(React.createElement(App));
  await screen.findByRole("heading", {
    name: "Planning is taking a little break",
  });
  assert.equal(
    screen.queryByRole("link", { name: "My Trips", exact: true }),
    null,
  );
  assert.equal(
    screen.queryByRole("link", { name: "My Preferences", exact: true }),
    null,
  );
  cleanup();
  window.history.replaceState({}, "", "/preferences");
  render(React.createElement(App));
  await screen.findByRole("heading", {
    name: "A little more personal, a little later",
  });
});

test("a failed configuration load provides a working Retry action", async () => {
  globalThis.fetch = async () => new Response("{}", { status: 500 });
  render(React.createElement(App));
  await screen.findByRole("heading", { name: "A little detour" });
  const retry = screen.getByRole("button", { name: "Try again" });
  globalThis.fetch = (input, options) =>
    String(input).includes("/config.test.json")
      ? Promise.resolve(new Response(JSON.stringify(config), { status: 200 }))
      : originalFetch(input, options);
  await user.click(retry);
  await screen.findByRole("heading", { name: /Good journeys start here/ });
});
