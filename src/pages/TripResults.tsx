import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Link,
  NavLink,
  Route,
  Routes,
  useLocation,
  useParams,
} from "react-router-dom";
import {
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  BookOpen,
  CalendarDays,
  Check,
  ChevronDown,
  Compass,
  Download,
  GitCompareArrows,
  Info,
  MapPin,
  RefreshCw,
  Route as RouteIcon,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { useConfig } from "../hooks/useConfig";
import { errorMessage } from "../services/apiClient";
import type { Trip } from "../types/schemas";
import {
  EmptyState,
  ErrorMessage,
  formatDate,
  formatPrice,
  LoadingPanel,
  Modal,
  Toast,
} from "../components/ui";
import { RecommendationCard } from "../components/RecommendationCard";
import { ItineraryTimeline } from "../components/ItineraryTimeline";

function Guidelines({ trip }: { trip: Trip }) {
  const [open, setOpen] = useState<number[]>([]);
  if (!trip.travel_guidelines.length)
    return (
      <EmptyState
        icon={<BookOpen size={30} />}
        title="You’re all caught up"
        description="No travel guidelines were returned for this journey. Check with your operator for applicable policies."
      />
    );
  return (
    <div className="guidelines-panel">
      <div className="section-title-row">
        <div>
          <span className="eyebrow">A LITTLE KNOW-HOW GOES A LONG WAY</span>
          <h2>Travel a little more prepared</h2>
          <p>Useful guidance returned by your travel planner.</p>
        </div>
        <ShieldCheck size={27} strokeWidth={1.4} />
      </div>
      <div className="guideline-list">
        {trip.travel_guidelines.map((item, index) => (
          <article key={`${item.topic}-${index}`} className="guideline-card">
            <button
              aria-expanded={open.includes(index)}
              aria-controls={`guideline-${index}`}
              onClick={() =>
                setOpen((value) =>
                  value.includes(index)
                    ? value.filter((id) => id !== index)
                    : [...value, index],
                )
              }
            >
              <span className="guideline-icon">
                <BookOpen size={19} />
              </span>
              <span>
                <h3>{item.topic}</h3>
                <p>{item.summary}</p>
              </span>
              <ChevronDown
                className={open.includes(index) ? "rotate" : ""}
                size={19}
              />
            </button>
            {open.includes(index) && (
              <div id={`guideline-${index}`} className="guideline-details">
                {item.details ? (
                  <p>{item.details}</p>
                ) : (
                  <p>No additional details were provided.</p>
                )}
                {item.source && (
                  <span className="source-reference">
                    Source: {item.source}
                  </span>
                )}
                {item.source_url && /^https?:\/\//.test(item.source_url) && (
                  <a href={item.source_url} target="_blank" rel="noreferrer">
                    View source <ArrowUpRight size={13} />
                  </a>
                )}
              </div>
            )}
          </article>
        ))}
      </div>
    </div>
  );
}

export function TripResults() {
  const { tripId } = useParams();
  const { config, service } = useConfig();
  const location = useLocation();
  const initialTrip = (location.state as { trip?: Trip } | null)?.trip;
  const [trip, setTrip] = useState<Trip | null>(
    initialTrip && initialTrip.trip_id === tripId ? initialTrip : null,
  );
  const [loading, setLoading] = useState(!trip);
  const [error, setError] = useState("");
  const [compareIds, setCompareIds] = useState<string[]>([]);
  const [comparisonOpen, setComparisonOpen] = useState(false);
  const [selection, setSelection] = useState(
    trip?.selected_recommendation_id ?? "",
  );
  const [saving, setSaving] = useState("");
  const [toast, setToast] = useState("");
  const load = useCallback(async () => {
    if (!tripId) return;
    setLoading(true);
    setError("");
    try {
      const result = await service.getTrip(tripId);
      setTrip(result);
      setSelection(result.selected_recommendation_id ?? "");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [service, tripId]);
  useEffect(() => {
    if (!initialTrip || initialTrip.trip_id !== tripId) void load();
  }, [tripId, load, initialTrip]);
  const compared = useMemo(
    () =>
      trip?.recommendations.filter((option) =>
        compareIds.includes(option.id),
      ) ?? [],
    [trip, compareIds],
  );

  async function select(id: string) {
    if (!trip) return;
    setError("");
    if (!config.api.endpoints.selectRecommendation) {
      setSelection(id);
      setToast(
        "Option selected for this view. This backend doesn’t support saving selections.",
      );
      return;
    }
    setSaving(id);
    try {
      const result = await service.selectRecommendation(trip.trip_id, id);
      setTrip(result);
      setSelection(result.selected_recommendation_id ?? id);
      setToast(
        "Your preferred option has been saved. No booking has been made.",
      );
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setSaving("");
    }
  }
  function download() {
    if (!trip) return;
    const text = [
      trip.is_sample ? "SAMPLE ITINERARY — NOT LIVE TRAVEL INFORMATION\n" : "",
      `${trip.trip_summary.origin} → ${trip.trip_summary.destination}`,
      formatDate(trip.trip_summary.travel_date),
      ...(trip.trip_summary.return_date
        ? [`Return: ${formatDate(trip.trip_summary.return_date)}`]
        : []),
      "",
      ...trip.itinerary.flatMap((step) => [
        `${step.date ? `${formatDate(step.date)} ` : ""}${step.time || ""} — ${step.title}`,
        step.description || "",
        step.location || "",
        "",
      ]),
      ...trip.agent_notes,
      ...(config.features.travelGuidelines
        ? [
            "",
            "TRAVEL GUIDELINES",
            ...trip.travel_guidelines.flatMap((item) => [
              item.topic,
              item.summary,
              item.details || "",
              item.source ? `Source: ${item.source}` : "",
              item.source_url || "",
              "",
            ]),
          ]
        : []),
    ].join("\n");
    const url = URL.createObjectURL(
      new Blob([text], { type: "text/plain;charset=utf-8" }),
    );
    const link = document.createElement("a");
    link.href = url;
    link.download = `roam-itinerary-${trip.trip_id}.txt`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setToast("Your itinerary has been downloaded.");
  }
  if (loading && !trip)
    return <LoadingPanel text="Finding your travel plan…" />;
  if (!trip)
    return (
      <div className="content-page">
        <Link to="/trips" className="back-link">
          <ArrowLeft size={16} /> My trips
        </Link>
        <ErrorMessage
          message={error || "This trip could not be found."}
          onRetry={load}
        />
      </div>
    );
  const pending = [
    "pending",
    "processing",
    "queued",
    "running",
    "in_progress",
  ].includes(trip.status.toLowerCase());
  return (
    <div className="content-page results-page">
      <Link
        to={config.features.tripHistory ? "/trips" : "/"}
        className="back-link"
      >
        <ArrowLeft size={15} />{" "}
        {config.features.tripHistory ? "Back to my trips" : "Back to planning"}
      </Link>
      <div className="result-heading">
        <div>
          <span className="eyebrow">
            <Sparkles size={13} /> A JOURNEY THAT’S YOURS
          </span>
          <h1>
            {trip.trip_summary.origin} <ArrowRight size={27} />{" "}
            {trip.trip_summary.destination}
            <span className="coral-text">.</span>
          </h1>
          <div className="trip-meta">
            <span>
              <CalendarDays size={14} />
              {formatDate(trip.trip_summary.travel_date)}
            </span>
            {trip.trip_summary.travellers && (
              <span>
                <Users size={14} />
                {trip.trip_summary.travellers}{" "}
                {trip.trip_summary.travellers === 1
                  ? "traveller"
                  : "travellers"}
              </span>
            )}
            <span className="trip-status">
              <span />
              {trip.status.replaceAll("_", " ")}
            </span>
          </div>
        </div>
        <div className="result-actions">
          {config.features.downloadItinerary && !!trip.itinerary.length && (
            <button className="button" onClick={download}>
              <Download size={16} /> Download itinerary
            </button>
          )}
          <Link to="/" className="button primary">
            <Compass size={16} /> Plan another trip
          </Link>
        </div>
      </div>
      {(trip.is_sample || config.app.environment === "demo") && (
        <div className="sample-notice">
          <Info size={17} />
          <span>
            <strong>Sample travel plan.</strong> This response comes from the
            local mock API. Schedules, options, and guidelines are illustrative
            and cannot be used for booking.
          </span>
        </div>
      )}
      {error && <ErrorMessage message={error} onRetry={load} />}
      {config.ui.showExecutionProgress && !!trip.execution_updates.length && (
        <section
          className="execution-updates"
          aria-label="Updates from your planner"
        >
          <h2>
            <Sparkles size={16} /> Updates from your planner
          </h2>
          <ol>
            {trip.execution_updates.map((update, index) => (
              <li key={index}>
                <span>{update.message}</span>
                {update.status && (
                  <small>{update.status.replaceAll("_", " ")}</small>
                )}
                {update.timestamp && (
                  <time dateTime={update.timestamp}>
                    {formatDate(update.timestamp, {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}
                  </time>
                )}
              </li>
            ))}
          </ol>
        </section>
      )}
      <div className="results-tabs">
        <NavLink to={`/trips/${encodeURIComponent(trip.trip_id)}`} end>
          <Sparkles size={16} /> Recommendations{" "}
          <span>{trip.recommendations.length}</span>
        </NavLink>
        <NavLink to={`/trips/${encodeURIComponent(trip.trip_id)}/itinerary`}>
          <RouteIcon size={16} /> Itinerary
        </NavLink>
        {config.features.travelGuidelines && (
          <NavLink to={`/trips/${encodeURIComponent(trip.trip_id)}/guidelines`}>
            <BookOpen size={16} /> Travel guidelines
          </NavLink>
        )}
      </div>
      {pending ? (
        <>
          <LoadingPanel text="Your travel plan is being prepared" />
          <div className="pending-refresh">
            <p>The travel service returned a status of “{trip.status}”.</p>
            <button className="button" onClick={load} disabled={loading}>
              <RefreshCw size={16} className={loading ? "spin" : ""} />
              Refresh plan
            </button>
          </div>
        </>
      ) : (
        <Routes>
          <Route
            index
            element={
              <>
                <div className="section-title-row recommendations-heading">
                  <div>
                    <h2>A few good ways to get there</h2>
                    <p>Find the journey that feels right for you.</p>
                  </div>
                  {config.features.recommendationComparison && (
                    <button
                      className="button"
                      onClick={() => setComparisonOpen(true)}
                      disabled={compared.length < 2}
                    >
                      <GitCompareArrows size={16} /> Compare
                      {compared.length ? ` (${compared.length})` : " options"}
                    </button>
                  )}
                </div>
                {trip.recommendations.length ? (
                  <>
                    <div className="recommendations-list">
                      {trip.recommendations.map((option) => (
                        <RecommendationCard
                          key={option.id}
                          option={option}
                          trip={trip}
                          selected={selection === option.id}
                          compared={compareIds.includes(option.id)}
                          comparisonEnabled={
                            config.features.recommendationComparison
                          }
                          saving={!!saving}
                          onSelect={() => {
                            void select(option.id);
                          }}
                          onCompare={() => {
                            if (compareIds.includes(option.id))
                              setCompareIds((value) =>
                                value.filter((id) => id !== option.id),
                              );
                            else if (compareIds.length < 3)
                              setCompareIds((value) => [...value, option.id]);
                            else
                              setToast(
                                "Compare up to three options at a time.",
                              );
                          }}
                        />
                      ))}
                    </div>
                    <p className="results-footnote">
                      <ShieldCheck size={14} />
                      {config.api.endpoints.selectRecommendation
                        ? "Choosing an option saves your preference to this trip."
                        : "This backend supports selections for the current view only."}{" "}
                      No booking or payment is made.
                    </p>
                  </>
                ) : (
                  <EmptyState
                    icon={<Compass size={30} />}
                    title="No options this time"
                    description="Your travel service didn’t return any recommendations. Try adjusting your dates, travel mode, or preferences."
                    action="Adjust my journey"
                  />
                )}
              </>
            }
          />
          <Route path="itinerary" element={<ItineraryTimeline trip={trip} />} />
          <Route
            path="guidelines"
            element={
              config.features.travelGuidelines ? (
                <Guidelines trip={trip} />
              ) : (
                <EmptyState
                  icon={<BookOpen size={30} />}
                  title="Travel guidelines are turned off"
                  description="This feature is disabled in the application configuration."
                />
              )
            }
          />
          <Route
            path="*"
            element={
              <EmptyState
                icon={<MapPin size={30} />}
                title="A little off the beaten path"
                description="That part of this journey doesn’t exist."
                action="Back to recommendations"
                to={`/trips/${encodeURIComponent(trip.trip_id)}`}
              />
            }
          />
        </Routes>
      )}
      {!!trip.agent_notes.length && (
        <div className="agent-notes">
          <div>
            <span className="section-icon">
              <Sparkles size={18} />
            </span>
            <h3>A note from your planner</h3>
          </div>
          {trip.agent_notes.map((note, index) => (
            <p key={index}>{note}</p>
          ))}
        </div>
      )}
      {comparisonOpen && (
        <Modal
          title="A little perspective helps"
          onClose={() => setComparisonOpen(false)}
        >
          <p className="modal-description">
            Compare the details returned by your travel planner.
          </p>
          <div className="comparison-scroll">
            <table className="comparison-table">
              <thead>
                <tr>
                  <th>Journey details</th>
                  {compared.map((option) => (
                    <th key={option.id}>
                      {option.name}
                      {option.preferred && (
                        <span>
                          <Sparkles size={12} /> Planner’s pick
                        </span>
                      )}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[
                  ["Operator", (o: (typeof compared)[number]) => o.operator],
                  ["Departure", (o: (typeof compared)[number]) => o.departure],
                  ["Arrival", (o: (typeof compared)[number]) => o.arrival],
                  ["Duration", (o: (typeof compared)[number]) => o.duration],
                  [
                    "Price",
                    (o: (typeof compared)[number]) =>
                      formatPrice(o.price, o.currency),
                  ],
                  [
                    "Availability",
                    (o: (typeof compared)[number]) => o.availability,
                  ],
                  [
                    "Why this option",
                    (o: (typeof compared)[number]) => o.reason,
                  ],
                ].map(([label, getValue]) => (
                  <tr key={String(label)}>
                    <th>{String(label)}</th>
                    {compared.map((option) => (
                      <td key={option.id}>
                        {(
                          getValue as (
                            option: (typeof compared)[number],
                          ) => string | null | undefined
                        )(option) || "Not provided"}
                      </td>
                    ))}
                  </tr>
                ))}
                <tr>
                  <th>Your choice</th>
                  {compared.map((option) => (
                    <td key={option.id}>
                      <button
                        className={`button small ${selection === option.id ? "selected-button" : "primary"}`}
                        disabled={!!saving || selection === option.id}
                        onClick={() => {
                          void select(option.id);
                        }}
                      >
                        {selection === option.id ? (
                          <>
                            <Check size={14} /> Selected
                          </>
                        ) : (
                          "Choose option"
                        )}
                      </button>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
        </Modal>
      )}
      {toast && <Toast message={toast} onClose={() => setToast("")} />}
    </div>
  );
}
