import { useCallback, useEffect, useState } from "react";
import {
  ArrowRight,
  Bus,
  Check,
  ChevronDown,
  Compass,
  Heart,
  Plane,
  Save,
  ShieldCheck,
  Sparkles,
  TrainFront,
} from "lucide-react";
import { useConfig } from "../hooks/useConfig";
import { ApiError, errorMessage } from "../services/apiClient";
import { emptyPreferences } from "../types/schemas";
import type { Preferences } from "../types/schemas";
import {
  EmptyState,
  ErrorMessage,
  Field,
  LoadingPanel,
  Toast,
} from "../components/ui";

export function MyPreferences() {
  const { config, service } = useConfig();
  const [form, setForm] = useState<Preferences>(emptyPreferences);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [budgetError, setBudgetError] = useState("");
  const [toast, setToast] = useState("");
  const [saved, setSaved] = useState(false);
  const load = useCallback(async () => {
    if (!config.features.travellerPreferences) return;
    setLoading(true);
    setError("");
    try {
      setForm(await service.getPreferences());
    } catch (err) {
      if (!(err instanceof ApiError && err.status === 404))
        setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [service, config.features.travellerPreferences]);
  useEffect(() => {
    void load();
  }, [load]);
  const update = <K extends keyof Preferences>(
    key: K,
    value: Preferences[K],
  ) => {
    setForm((previous) => ({ ...previous, [key]: value }));
    setSaved(false);
  };
  async function save(event: React.FormEvent) {
    event.preventDefault();
    setBudgetError("");
    if (
      form.budget !== null &&
      (!Number.isFinite(form.budget) || form.budget <= 0)
    ) {
      setBudgetError("Enter a budget greater than zero.");
      return;
    }
    setSaving(true);
    setError("");
    try {
      await service.savePreferences(form);
      setSaved(true);
      setToast("Your travel preferences have been saved.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving(false);
    }
  }
  if (!config.features.travellerPreferences)
    return (
      <EmptyState
        icon={<Heart size={30} />}
        title="A little more personal, a little later"
        description="Saved preferences are currently turned off in this deployment."
      />
    );
  return (
    <div className="content-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">IT’S THE LITTLE THINGS</span>
          <h1>
            A little more you<span className="coral-text">.</span>
          </h1>
          <p>The way you like to travel, ready for your next adventure.</p>
        </div>
        <span className="heading-note">
          <Heart size={17} /> Your journey. Your way.
        </span>
      </div>
      {loading ? (
        <LoadingPanel text="Getting to know your travel style…" />
      ) : (
        <div className="preferences-layout">
          <form
            className="white-panel preference-form"
            onSubmit={save}
            noValidate
          >
            <div className="panel-heading">
              <span className="section-icon">
                <Heart size={22} />
              </span>
              <div>
                <h2>Your travel preferences</h2>
                <p>Make every journey feel a little more like you.</p>
              </div>
            </div>
            {error && <ErrorMessage message={error} onRetry={load} />}
            <fieldset disabled={saving}>
              <div className="field">
                <label id="preferred-mode-label">
                  Your preferred way to go
                </label>
                <div
                  className="mode-options"
                  role="group"
                  aria-labelledby="preferred-mode-label"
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
                      aria-pressed={form.travel_mode === mode.value}
                      className={
                        form.travel_mode === mode.value ? "selected" : ""
                      }
                      onClick={() => {
                        update("travel_mode", mode.value);
                        update("class_preference", "any");
                      }}
                    >
                      <mode.icon size={19} />
                      <span>{mode.label}</span>
                      {form.travel_mode === mode.value && (
                        <Check size={12} className="mode-check" />
                      )}
                    </button>
                  ))}
                </div>
              </div>
              <div className="two-columns">
                <Field label="Preferred departure time">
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
                <Field label="Preferred travel class">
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
                <Field label="Usual budget per person (₹)" error={budgetError}>
                  {(id, errorId) => (
                    <div className="input-wrap">
                      <span>₹</span>
                      <input
                        id={id}
                        type="number"
                        min={1}
                        placeholder="I’m flexible"
                        value={form.budget ?? ""}
                        onChange={(event) =>
                          update(
                            "budget",
                            event.target.value === ""
                              ? null
                              : event.target.valueAsNumber,
                          )
                        }
                        aria-invalid={!!budgetError}
                        aria-describedby={errorId}
                      />
                    </div>
                  )}
                </Field>
                <Field label="Preferred seat">
                  {(id) => (
                    <div className="select-wrap">
                      <select
                        id={id}
                        value={form.seat_preference}
                        onChange={(event) =>
                          update("seat_preference", event.target.value)
                        }
                      >
                        <option value="any">No preference</option>
                        <option value="window">By the window</option>
                        <option value="aisle">On the aisle</option>
                        <option value="lower_berth">Lower berth</option>
                      </select>
                      <ChevronDown size={15} />
                    </div>
                  )}
                </Field>
              </div>
              <Field
                label="The little extras"
                hint="Your backend shares these preferences with your planning session."
              >
                {(id) => (
                  <textarea
                    id={id}
                    rows={4}
                    placeholder="Scenic routes, a quieter carriage, a little extra legroom… Tell us what makes a good journey for you."
                    value={form.other_preferences}
                    onChange={(event) =>
                      update("other_preferences", event.target.value)
                    }
                    maxLength={2000}
                  />
                )}
              </Field>
              <div className="preference-save-row">
                <span>
                  <ShieldCheck size={15} />
                  {saved
                    ? "Saved to your travel profile"
                    : "A little thought for your next journey"}
                </span>
                <button
                  className="button primary"
                  type="submit"
                  disabled={saving}
                >
                  {saving ? (
                    <span className="spinner" />
                  ) : saved ? (
                    <Check size={16} />
                  ) : (
                    <Save size={16} />
                  )}
                  {saving
                    ? "Saving preferences…"
                    : saved
                      ? "Preferences saved"
                      : "Save my preferences"}
                </button>
              </div>
            </fieldset>
          </form>
          <aside className="preferences-explainer">
            <div className="preferences-heart">
              <Heart size={34} strokeWidth={1.2} />
              <Sparkles size={18} />
            </div>
            <span className="eyebrow">THOUGHTFULLY PERSONAL</span>
            <h2>
              Less repeating.
              <br />
              More getting away.
            </h2>
            <p>
              Save the things that matter to you. Your travel service can use
              your profile to help plan future journeys.
            </p>
            <div>
              <Check size={16} />
              <p>
                Start your next plan with your preferred mode, class, and
                budget.
              </p>
            </div>
            <div>
              <Check size={16} />
              <p>
                Adjust anything for a particular trip. Your plans are always
                yours.
              </p>
            </div>
            <div>
              <Check size={16} />
              <p>
                Preferences are saved by your backend, ready when you return.
              </p>
            </div>
            <span className="explainer-end">
              A little thought goes a long way. <ArrowRight size={14} />
            </span>
          </aside>
        </div>
      )}
      {toast && <Toast message={toast} onClose={() => setToast("")} />}
    </div>
  );
}
