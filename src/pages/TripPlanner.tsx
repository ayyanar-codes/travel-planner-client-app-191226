import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowDown,
  ArrowLeftRight,
  ArrowRight,
  ArrowUpRight,
  Backpack,
  Bus,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  Compass,
  Globe2,
  Heart,
  Leaf,
  MapPin,
  Minus,
  Plane,
  Plus,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Sun,
  TrainFront,
  Users,
  WandSparkles,
  X,
} from "lucide-react";
import { useConfig } from "../hooks/useConfig";
import { errorMessage } from "../services/apiClient";
import { validateTrip } from "../types/schemas";
import type { TripDetails } from "../types/schemas";
import { EmptyState, ErrorMessage, Field, Toast } from "../components/ui";

const destinations = [
  {
    name: "Bali",
    country: "Indonesia",
    image: "bali",
    tag: "A little tropical escape",
    destination: "Bali, Indonesia",
  },
  {
    name: "Kyoto",
    country: "Japan",
    image: "kyoto",
    tag: "Find your moment of zen",
    destination: "Kyoto, Japan",
  },
  {
    name: "Goa",
    country: "India",
    image: "goa",
    tag: "Slow days, golden skies",
    destination: "Goa, India",
  },
];
const initial: TripDetails = {
  origin: "",
  destination: "",
  travel_date: "",
  return_date: null,
  journey_type: "one_way",
  travellers: 1,
  travel_mode: "any",
  budget: null,
  currency: "INR",
  departure_preference: "any",
  arrival_preference: "any",
  class_preference: "any",
  direct_preferred: true,
  additional_requirements: "",
  traveller_type: "individual",
  special_requirements: "",
};

export function TripPlanner() {
  const { config, service } = useConfig();
  const navigate = useNavigate();
  const [form, setForm] = useState<TripDetails>(initial);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [advanced, setAdvanced] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [toast, setToast] = useState("");
  const [preferencesState, setPreferencesState] = useState<
    "loading" | "loaded" | "unavailable"
  >("loading");
  const [saved, setSaved] = useState<string[]>([]);
  const formRef = useRef<HTMLFormElement>(null);
  const dirty = useRef(false);
  const generation = useRef(0);
  useEffect(() => {
    let current = true;
    if (!config.features.travellerPreferences) {
      setPreferencesState("unavailable");
      return;
    }
    service
      .getPreferences()
      .then((preferences) => {
        if (!current) return;
        if (!dirty.current)
          setForm((value) => ({
            ...value,
            travel_mode: preferences.travel_mode,
            departure_preference: preferences.departure_preference,
            class_preference: preferences.class_preference,
            budget: preferences.budget,
          }));
        setPreferencesState("loaded");
      })
      .catch(() => {
        if (current) setPreferencesState("unavailable");
      });
    return () => {
      current = false;
    };
  }, [service, config.features.travellerPreferences]);
  useEffect(
    () => () => {
      generation.current += 1;
    },
    [],
  );

  const update = <K extends keyof TripDetails>(
    key: K,
    value: TripDetails[K],
  ) => {
    dirty.current = true;
    setForm((previous) => ({ ...previous, [key]: value }));
    setErrors((previous) => ({ ...previous, [key]: "" }));
  };
  const chooseDestination = (destination: string) => {
    update("destination", destination);
    setToast(`${destination} added to your journey`);
    formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  const generate = async (event?: React.FormEvent) => {
    event?.preventDefault();
    if (loading) return;
    const details = {
      ...form,
      origin: form.origin.trim(),
      destination: form.destination.trim(),
      return_date: form.journey_type === "one_way" ? null : form.return_date,
    };
    const validation = validateTrip(details);
    setErrors(validation);
    if (Object.keys(validation).length) {
      if (validation.budget) setAdvanced(true);
      requestAnimationFrame(() =>
        formRef.current
          ?.querySelector<HTMLElement>('[aria-invalid="true"]')
          ?.focus(),
      );
      return;
    }
    setError("");
    setLoading(true);
    const request = ++generation.current;
    try {
      const trip = await service.generateTrip(details);
      if (request !== generation.current) return;
      navigate(`/trips/${encodeURIComponent(trip.trip_id)}`, {
        state: { trip },
      });
    } catch (err) {
      if (request === generation.current) {
        setError(errorMessage(err));
        setLoading(false);
      }
    }
  };

  if (!config.features.tripPlanning)
    return (
      <EmptyState
        icon={<Compass size={32} />}
        title="Planning is taking a little break"
        description="Trip planning is currently turned off in this deployment."
      />
    );

  return (
    <div className="planner-page">
      <div className="page-heading">
        <div>
          <div className="eyebrow">
            <span /> THE WORLD IS CALLING
          </div>
          <h1>
            Good journeys start here<span className="coral-text">.</span>
          </h1>
          <p>
            A place in mind? A little wanderlust? Let’s make a plan that feels
            like you.
          </p>
        </div>
        <span className="heading-note">
          <Sun size={17} /> A little adventure looks good on you
        </span>
      </div>
      <section className="hero">
        <img
          src="/images/lago-di-braies.jpg"
          alt="A wooden boat on the emerald waters of Lago di Braies in the Italian Dolomites"
          fetchPriority="high"
        />
        <div className="hero-shade" />
        <div className="hero-content">
          <span className="hero-kicker">
            <Sparkles size={13} /> YOUR NEXT CHAPTER AWAITS
          </span>
          <h2>
            Less planning.
            <br />
            More exploring.
          </h2>
          <p>
            Thoughtful journeys, made just for you.
            <br />
            You bring the wanderlust. We’ll bring the plan.
          </p>
          <button
            onClick={() =>
              formRef.current?.scrollIntoView({
                behavior: "smooth",
                block: "start",
              })
            }
          >
            Find your next adventure <ArrowDown size={15} />
          </button>
        </div>
        <button
          className="hero-location"
          onClick={() => chooseDestination("Lago di Braies, Italy")}
        >
          <span>
            <small>A LITTLE INSPIRATION</small>
            <strong>
              <MapPin size={14} /> Lago di Braies, Italy
            </strong>
          </span>
          <span className="hero-location-arrow">
            <ArrowUpRight size={19} />
          </span>
        </button>
        <span className="hero-photo-credit">
          A new perspective is closer than you think.
        </span>
      </section>

      {config.app.environment === "demo" && (
        <div className="demo-banner">
          <span className="demo-label">DEMO WORKSPACE</span>
          <span>
            Explore with a local sample API. Plans and travel details are
            illustrative.
          </span>
          <Link to="/about">
            Learn more <ArrowUpRight size={13} />
          </Link>
        </div>
      )}
      <div className="planner-layout">
        <form
          className="planner-card"
          onSubmit={generate}
          ref={formRef}
          noValidate
        >
          <div className="planner-card-heading">
            <div className="section-icon">
              <Compass size={22} strokeWidth={1.6} />
            </div>
            <div>
              <h2>Where are we headed?</h2>
              <p>Every great trip starts with a few little details.</p>
            </div>
            <span className="form-step">LET’S MAKE IT HAPPEN</span>
          </div>
          <fieldset disabled={loading} className="planner-fieldset">
            <div
              className="journey-type"
              role="group"
              aria-label="Journey type"
            >
              <button
                type="button"
                aria-pressed={form.journey_type === "one_way"}
                className={form.journey_type === "one_way" ? "selected" : ""}
                onClick={() => update("journey_type", "one_way")}
              >
                <ArrowRight size={15} /> One way
              </button>
              <button
                type="button"
                aria-pressed={form.journey_type === "round_trip"}
                className={form.journey_type === "round_trip" ? "selected" : ""}
                onClick={() => update("journey_type", "round_trip")}
              >
                <ArrowLeftRight size={15} /> Round trip
              </button>
            </div>
            <div className="route-fields">
              <Field label="From" error={errors.origin}>
                {(id, errorId) => (
                  <div
                    className={`input-wrap ${errors.origin ? "invalid" : ""}`}
                  >
                    <MapPin size={17} />
                    <input
                      id={id}
                      placeholder="Your starting city"
                      autoComplete="off"
                      value={form.origin}
                      onChange={(event) => update("origin", event.target.value)}
                      aria-invalid={!!errors.origin}
                      aria-describedby={errorId}
                      required
                    />
                  </div>
                )}
              </Field>
              <button
                type="button"
                className="swap-button"
                title="Swap origin and destination"
                aria-label="Swap origin and destination"
                onClick={() => {
                  setForm((value) => ({
                    ...value,
                    origin: value.destination,
                    destination: value.origin,
                  }));
                  setErrors((value) => ({
                    ...value,
                    origin: "",
                    destination: "",
                  }));
                }}
              >
                <ArrowLeftRight size={15} />
              </button>
              <Field label="To" error={errors.destination}>
                {(id, errorId) => (
                  <div
                    className={`input-wrap ${errors.destination ? "invalid" : ""}`}
                  >
                    <MapPin size={17} />
                    <input
                      id={id}
                      placeholder="Somewhere wonderful"
                      autoComplete="off"
                      value={form.destination}
                      onChange={(event) =>
                        update("destination", event.target.value)
                      }
                      aria-invalid={!!errors.destination}
                      aria-describedby={errorId}
                      required
                    />
                  </div>
                )}
              </Field>
            </div>
            <div className="date-traveller-fields">
              <Field label="Departure" error={errors.travel_date}>
                {(id, errorId) => (
                  <div
                    className={`input-wrap ${errors.travel_date ? "invalid" : ""}`}
                  >
                    <CalendarDays size={16} />
                    <input
                      type="date"
                      id={id}
                      aria-label="Departure date"
                      value={form.travel_date}
                      onChange={(event) =>
                        update("travel_date", event.target.value)
                      }
                      required
                      aria-invalid={!!errors.travel_date}
                      aria-describedby={errorId}
                    />
                  </div>
                )}
              </Field>
              <Field label="Return" error={errors.return_date}>
                {(id, errorId) => (
                  <div
                    className={`input-wrap ${form.journey_type === "one_way" ? "muted-input" : ""} ${errors.return_date ? "invalid" : ""}`}
                  >
                    <CalendarDays size={16} />
                    {form.journey_type === "one_way" ? (
                      <button
                        type="button"
                        id={id}
                        className="enable-return"
                        onClick={() => update("journey_type", "round_trip")}
                      >
                        Add a return <Plus size={13} />
                      </button>
                    ) : (
                      <input
                        type="date"
                        id={id}
                        aria-label="Return date"
                        min={form.travel_date || undefined}
                        value={form.return_date ?? ""}
                        onChange={(event) =>
                          update("return_date", event.target.value || null)
                        }
                        aria-invalid={!!errors.return_date}
                        aria-describedby={errorId}
                      />
                    )}
                  </div>
                )}
              </Field>
              <Field label="Travellers" error={errors.travellers}>
                {(id, errorId) => (
                  <div className="input-wrap traveller-input">
                    <Users size={16} />
                    <input
                      id={id}
                      type="number"
                      min={1}
                      max={99}
                      value={
                        Number.isNaN(form.travellers) ? "" : form.travellers
                      }
                      onChange={(event) =>
                        update("travellers", event.target.valueAsNumber)
                      }
                      aria-invalid={!!errors.travellers}
                      aria-describedby={errorId}
                      required
                    />
                    <div>
                      <button
                        type="button"
                        aria-label="Remove one traveller"
                        disabled={form.travellers <= 1}
                        onClick={() =>
                          update(
                            "travellers",
                            Math.max(1, (form.travellers || 1) - 1),
                          )
                        }
                      >
                        <Minus size={11} />
                      </button>
                      <button
                        type="button"
                        aria-label="Add one traveller"
                        disabled={form.travellers >= 99}
                        onClick={() =>
                          update("travellers", (form.travellers || 0) + 1)
                        }
                      >
                        <Plus size={11} />
                      </button>
                    </div>
                  </div>
                )}
              </Field>
            </div>
            <div className="field mode-field">
              <label id="mode-label">How would you like to travel?</label>
              <div
                className="mode-options"
                role="group"
                aria-labelledby="mode-label"
              >
                {[
                  { value: "any", label: "Any mode", icon: Compass },
                  { value: "flight", label: "Flight", icon: Plane },
                  { value: "train", label: "Train", icon: TrainFront },
                  { value: "bus", label: "Bus", icon: Bus },
                ].map((mode) => (
                  <button
                    type="button"
                    key={mode.value}
                    className={
                      form.travel_mode === mode.value ? "selected" : ""
                    }
                    aria-pressed={form.travel_mode === mode.value}
                    onClick={() => {
                      update("travel_mode", mode.value);
                      update("class_preference", "any");
                    }}
                  >
                    <mode.icon size={18} strokeWidth={1.6} />
                    <span>{mode.label}</span>
                    {form.travel_mode === mode.value && (
                      <Check size={12} className="mode-check" />
                    )}
                  </button>
                ))}
              </div>
            </div>
            <div className="preferences-toggle">
              <button
                type="button"
                aria-expanded={advanced}
                aria-controls="travel-preferences"
                onClick={() => setAdvanced((value) => !value)}
              >
                <SlidersHorizontal size={17} />
                <span>
                  Make it more you
                  <small>Budget, comfort & the little extras</small>
                </span>
                <span className="optional-tag">OPTIONAL</span>
                <ChevronDown size={17} className={advanced ? "rotate" : ""} />
              </button>
            </div>
            {advanced && (
              <div className="advanced-fields" id="travel-preferences">
                <div className="two-columns">
                  <Field label="Budget per person (₹)" error={errors.budget}>
                    {(id, errorId) => (
                      <div
                        className={`input-wrap ${errors.budget ? "invalid" : ""}`}
                      >
                        <span>₹</span>
                        <input
                          type="number"
                          id={id}
                          min={1}
                          placeholder="Keep it flexible"
                          value={form.budget ?? ""}
                          onChange={(event) =>
                            update(
                              "budget",
                              event.target.value === ""
                                ? null
                                : event.target.valueAsNumber,
                            )
                          }
                          aria-invalid={!!errors.budget}
                          aria-describedby={errorId}
                        />
                      </div>
                    )}
                  </Field>
                  <Field label="Travel class">
                    {(id) => (
                      <div className="select-wrap">
                        <select
                          id={id}
                          value={form.class_preference}
                          onChange={(event) =>
                            update("class_preference", event.target.value)
                          }
                        >
                          <option value="any">No preference</option>
                          {(form.travel_mode === "train"
                            ? [
                                ["sleeper", "Sleeper"],
                                ["second_ac", "Second AC"],
                                ["first_ac", "First AC"],
                              ]
                            : form.travel_mode === "bus"
                              ? [
                                  ["seater", "Seater"],
                                  ["sleeper", "Sleeper"],
                                  ["ac", "Air-conditioned"],
                                ]
                              : [
                                  ["economy", "Economy"],
                                  ["premium_economy", "Premium economy"],
                                  ["business", "Business"],
                                ]
                          ).map(([value, label]) => (
                            <option key={value} value={value}>
                              {label}
                            </option>
                          ))}
                        </select>
                        <ChevronDown size={15} />
                      </div>
                    )}
                  </Field>
                  <Field label="Preferred departure">
                    {(id) => (
                      <div className="select-wrap">
                        <select
                          id={id}
                          value={form.departure_preference}
                          onChange={(event) =>
                            update("departure_preference", event.target.value)
                          }
                        >
                          <option value="any">Any time works</option>
                          <option value="morning">Morning</option>
                          <option value="afternoon">Afternoon</option>
                          <option value="evening">Evening</option>
                        </select>
                        <ChevronDown size={15} />
                      </div>
                    )}
                  </Field>
                  <Field label="Preferred arrival">
                    {(id) => (
                      <div className="select-wrap">
                        <select
                          id={id}
                          value={form.arrival_preference}
                          onChange={(event) =>
                            update("arrival_preference", event.target.value)
                          }
                        >
                          <option value="any">Any time works</option>
                          <option value="morning">Morning</option>
                          <option value="afternoon">Afternoon</option>
                          <option value="evening">Evening</option>
                        </select>
                        <ChevronDown size={15} />
                      </div>
                    )}
                  </Field>
                  <Field label="Who’s coming along?">
                    {(id) => (
                      <div className="select-wrap">
                        <select
                          id={id}
                          value={form.traveller_type}
                          onChange={(event) =>
                            update("traveller_type", event.target.value)
                          }
                        >
                          <option value="individual">Solo traveller</option>
                          <option value="family">Family</option>
                          <option value="business">Business traveller</option>
                          <option value="group">A group of explorers</option>
                        </select>
                        <ChevronDown size={15} />
                      </div>
                    )}
                  </Field>
                  <div className="field">
                    <label htmlFor="direct-journey">A simpler journey</label>
                    <label className="checkbox-label" htmlFor="direct-journey">
                      <input
                        id="direct-journey"
                        type="checkbox"
                        checked={form.direct_preferred}
                        onChange={(event) =>
                          update("direct_preferred", event.target.checked)
                        }
                      />
                      <span>Prefer a direct route</span>
                    </label>
                  </div>
                </div>
                <Field label="Anything else we should know?">
                  {(id) => (
                    <textarea
                      id={id}
                      rows={2}
                      placeholder="A window seat, a scenic route, room for a little adventure…"
                      value={form.additional_requirements}
                      onChange={(event) =>
                        update("additional_requirements", event.target.value)
                      }
                      maxLength={2000}
                    />
                  )}
                </Field>
                <Field label="Special requirements">
                  {(id) => (
                    <input
                      id={id}
                      placeholder="Accessibility needs, travelling with little ones…"
                      value={form.special_requirements}
                      onChange={(event) =>
                        update("special_requirements", event.target.value)
                      }
                      maxLength={1000}
                    />
                  )}
                </Field>
              </div>
            )}
            {error && (
              <ErrorMessage
                message={error}
                onRetry={() => {
                  void generate();
                }}
              />
            )}
            <button
              type="submit"
              className="generate-button"
              disabled={!config.agent.enabled || loading}
            >
              <span>
                {loading ? (
                  <span className="spinner" />
                ) : (
                  <Sparkles size={18} />
                )}
                {loading
                  ? "Your travel plan is being prepared…"
                  : "Generate My Travel Plan"}
              </span>
              {!loading && <ArrowRight size={19} />}
            </button>
            <p
              className="form-reassurance"
              role={loading ? "status" : undefined}
            >
              {loading ? (
                "Your request is with the travel service. This can take a moment."
              ) : (
                <>
                  <ShieldCheck size={13} /> Tailored to you. Thoughtfully put
                  together.
                </>
              )}
            </p>
          </fieldset>
        </form>

        <aside className="planner-aside">
          <section className="how-it-works">
            <span className="aside-kicker">
              <Sparkles size={13} /> A LITTLE TRAVEL MAGIC
            </span>
            <h2>
              Your journey.
              <br />
              Our attention to detail.
            </h2>
            <p>
              All the moving parts, brought
              <br className="desktop-break" /> together beautifully.
            </p>
            <div className="how-step">
              <span>
                <Compass size={18} />
              </span>
              <div>
                <h3>Tell us your kind of trip</h3>
                <p>The where, the when, and what matters to you.</p>
              </div>
            </div>
            <div className="how-step">
              <span>
                <WandSparkles size={18} />
              </span>
              <div>
                <h3>We connect the dots</h3>
                <p>Your planner finds options that fit your preferences.</p>
              </div>
            </div>
            <div className="how-step">
              <span>
                <Backpack size={18} />
              </span>
              <div>
                <h3>Make it a journey to remember</h3>
                <p>Compare, explore your itinerary, and get ready to go.</p>
              </div>
            </div>
            <div className="aside-bottom">
              <Leaf size={15} /> Less hassle. More happy memories.
            </div>
          </section>
          <section className="preferences-nudge">
            <span className="nudge-icon">
              <Heart size={18} />
            </span>
            <div>
              <h3>A trip that feels like you</h3>
              <p>
                {preferencesState === "loaded"
                  ? "Your travel profile is connected. Make your next journey more you."
                  : preferencesState === "loading"
                    ? "Checking your saved preferences…"
                    : "Save the little things you love for your next journey."}
              </p>
              {config.features.travellerPreferences && (
                <Link to="/preferences">
                  {preferencesState === "loaded"
                    ? "Edit your preferences"
                    : "Set your preferences"}{" "}
                  <ChevronRight size={13} />
                </Link>
              )}
            </div>
          </section>
        </aside>
      </div>

      <section className="inspiration-section">
        <div className="section-title-row">
          <div>
            <span className="eyebrow">A LITTLE INSPIRATION</span>
            <h2>
              Somewhere new, something you<span className="coral-text">.</span>
            </h2>
            <p>For the days you know you want to go, just not where.</p>
          </div>
          <span className="curated-label">
            <Globe2 size={15} /> Places to spark your wanderlust
          </span>
        </div>
        <div className="destination-grid">
          {destinations.map((destination) => (
            <article className="destination-card" key={destination.name}>
              <button
                className="destination-image-button"
                onClick={() => chooseDestination(destination.destination)}
                aria-label={`Plan a trip to ${destination.name}`}
              >
                <img
                  src={`/images/${destination.image}.jpg`}
                  alt={
                    destination.name === "Bali"
                      ? "Lakeside temple and lush tropical greenery in Bali"
                      : destination.name === "Kyoto"
                        ? "Traditional Japanese pagoda overlooking the streets of Kyoto"
                        : "Golden sunshine over a palm-lined beach in Goa"
                  }
                  loading="lazy"
                />
                <span className="destination-tag">{destination.tag}</span>
              </button>
              <button
                className={`save-destination ${saved.includes(destination.name) ? "is-saved" : ""}`}
                aria-label={`${saved.includes(destination.name) ? "Remove" : "Save"} ${destination.name} inspiration`}
                aria-pressed={saved.includes(destination.name)}
                onClick={() => {
                  setSaved((value) =>
                    value.includes(destination.name)
                      ? value.filter((name) => name !== destination.name)
                      : [...value, destination.name],
                  );
                  setToast(
                    saved.includes(destination.name)
                      ? `${destination.name} removed from this visit’s favourites`
                      : `${destination.name} saved as inspiration for this visit`,
                  );
                }}
              >
                <Heart
                  size={16}
                  fill={
                    saved.includes(destination.name) ? "currentColor" : "none"
                  }
                />
              </button>
              <div className="destination-info">
                <div>
                  <h3>
                    {destination.name}
                    <span>{destination.country}</span>
                  </h3>
                  <p>
                    <MapPin size={12} /> A change of scenery awaits
                  </p>
                </div>
                <button
                  aria-label={`Choose ${destination.name} as your destination`}
                  onClick={() => chooseDestination(destination.destination)}
                >
                  <ArrowUpRight size={19} />
                </button>
              </div>
            </article>
          ))}
        </div>
        <p className="inspiration-disclaimer">
          A little inspiration, not travel recommendations. Your personal plan
          is created when you submit your journey.
        </p>
      </section>
      <div className="bottom-note">
        <span>
          <Compass size={20} strokeWidth={1.4} />
        </span>
        <p>
          Every journey is different. <strong>Yours should be, too.</strong>
        </p>
        <span className="bottom-note-line" />
        <Sparkles size={17} />
      </div>
      {toast && <Toast message={toast} onClose={() => setToast("")} />}
      {loading && (
        <div className="planning-live-status" role="status">
          <span className="spinner" />
          <span>Your travel plan is being prepared</span>
          <button
            aria-label="Hide planning notification"
            onClick={(event) => {
              event.currentTarget.parentElement?.setAttribute("hidden", "");
            }}
          >
            <X size={14} />
          </button>
        </div>
      )}
    </div>
  );
}
