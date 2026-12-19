import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Compass,
  Map,
  MapPin,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useConfig } from "../hooks/useConfig";
import { errorMessage } from "../services/apiClient";
import type { Trip } from "../types/schemas";
import {
  EmptyState,
  ErrorMessage,
  formatDate,
  LoadingPanel,
  Modal,
  Toast,
} from "../components/ui";

export function MyTrips() {
  const { config, service } = useConfig();
  const [trips, setTrips] = useState<Trip[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("all");
  const [page, setPage] = useState(1);
  const [deleteId, setDeleteId] = useState("");
  const [deleting, setDeleting] = useState(false);
  const [toast, setToast] = useState("");
  const load = useCallback(async () => {
    if (!config.features.tripHistory) return;
    setError("");
    setLoading(true);
    try {
      const result = await service.getHistory();
      setTrips(
        [...result].sort((a, b) =>
          (b.created_at ?? "").localeCompare(a.created_at ?? ""),
        ),
      );
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, [config.features.tripHistory, service]);
  useEffect(() => {
    void load();
  }, [load]);
  const filtered = useMemo(
    () =>
      trips.filter(
        (trip) =>
          (status === "all" || trip.status === status) &&
          `${trip.trip_summary.origin} ${trip.trip_summary.destination}`
            .toLocaleLowerCase()
            .includes(search.toLocaleLowerCase()),
      ),
    [trips, search, status],
  );
  const pages = Math.max(
    1,
    Math.ceil(filtered.length / config.ui.itemsPerPage),
  );
  const actualPage = Math.min(page, pages);
  const displayed = filtered.slice(
    (actualPage - 1) * config.ui.itemsPerPage,
    actualPage * config.ui.itemsPerPage,
  );
  async function deleteTrip() {
    setDeleting(true);
    setError("");
    try {
      await service.deleteTrip(deleteId);
      setTrips((value) => value.filter((trip) => trip.trip_id !== deleteId));
      setDeleteId("");
      setToast("Trip removed from your saved journeys.");
    } catch (err) {
      setDeleteId("");
      setError(errorMessage(err));
    } finally {
      setDeleting(false);
    }
  }
  if (!config.features.tripHistory)
    return (
      <EmptyState
        icon={<Map size={30} />}
        title="Your journeys, a little later"
        description="Trip history is currently turned off in this deployment."
      />
    );
  return (
    <div className="content-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">YOUR COLLECTION OF POSSIBILITIES</span>
          <h1>
            Journeys worth keeping<span className="coral-text">.</span>
          </h1>
          <p>Your plans, your places, your next great memories.</p>
        </div>
        {config.features.tripPlanning && (
          <Link to="/" className="button primary">
            <Plus size={17} /> Plan a new trip
          </Link>
        )}
      </div>
      <div className="trips-intro">
        <span className="trips-intro-icon">
          <Map size={27} strokeWidth={1.3} />
        </span>
        <div>
          <h2>Every journey has a story.</h2>
          <p>
            Here’s where yours come together. Pick up a plan right where you
            left off.
          </p>
        </div>
        <Compass size={65} strokeWidth={0.7} />
      </div>
      {error && <ErrorMessage message={error} onRetry={load} />}
      {loading ? (
        <LoadingPanel text="Gathering your journeys…" />
      ) : !trips.length && !error ? (
        <div className="white-panel">
          <EmptyState
            icon={<Map size={34} />}
            title="The first of many adventures"
            description="Your travel plans will find a home here. Start with a place you’ve always wanted to go."
            action={
              config.features.tripPlanning ? "Plan my first trip" : undefined
            }
          />
        </div>
      ) : (
        !!trips.length && (
          <>
            <div className="trip-toolbar">
              <h2>
                My trips <span>{trips.length}</span>
              </h2>
              <div>
                <div className="input-wrap search-field">
                  <Search size={16} />
                  <input
                    aria-label="Search trips by city"
                    placeholder="Find a journey…"
                    value={search}
                    onChange={(event) => {
                      setSearch(event.target.value);
                      setPage(1);
                    }}
                  />
                </div>
                <div className="select-wrap">
                  <select
                    aria-label="Filter trips by status"
                    value={status}
                    onChange={(event) => {
                      setStatus(event.target.value);
                      setPage(1);
                    }}
                  >
                    <option value="all">All journeys</option>
                    {[...new Set(trips.map((trip) => trip.status))].map(
                      (value) => (
                        <option key={value} value={value}>
                          {value.replaceAll("_", " ")}
                        </option>
                      ),
                    )}
                  </select>
                  <ChevronDown size={14} />
                </div>
              </div>
            </div>
            {displayed.length ? (
              <div className="trips-grid">
                {displayed.map((trip, index) => (
                  <article className="trip-history-card" key={trip.trip_id}>
                    <div className={`trip-art trip-art-${index % 3}`}>
                      <MapPin size={46} strokeWidth={1} />
                      <span>
                        {trip.is_sample
                          ? "SAMPLE JOURNEY"
                          : "YOUR NEXT CHAPTER"}
                      </span>
                      <span className="trip-art-line" />
                      <Compass
                        className="trip-art-compass"
                        size={130}
                        strokeWidth={0.5}
                      />
                    </div>
                    <div className="trip-history-content">
                      <div className="trip-history-heading">
                        <h3>
                          {trip.trip_summary.origin}
                          <ArrowRight size={15} />
                          {trip.trip_summary.destination}
                        </h3>
                        <span className="trip-status">
                          <span />
                          {trip.status.replaceAll("_", " ")}
                        </span>
                      </div>
                      <p>
                        <CalendarDays size={14} />
                        {formatDate(trip.trip_summary.travel_date)}
                      </p>
                      {trip.created_at && (
                        <p className="trip-created">
                          Created {formatDate(trip.created_at)}
                        </p>
                      )}
                      {trip.selected_recommendation_id && (
                        <p className="selected-trip">
                          <Sparkles size={13} />
                          {trip.recommendations.find(
                            (option) =>
                              option.id === trip.selected_recommendation_id,
                          )?.name || "Preferred option selected"}
                        </p>
                      )}
                      <div className="trip-card-actions">
                        <Link
                          className="button primary"
                          to={`/trips/${encodeURIComponent(trip.trip_id)}`}
                        >
                          Open travel plan <ArrowRight size={15} />
                        </Link>
                        {config.api.endpoints.deleteTrip && (
                          <button
                            className="icon-button"
                            aria-label={`Delete trip from ${trip.trip_summary.origin} to ${trip.trip_summary.destination}`}
                            onClick={() => setDeleteId(trip.trip_id)}
                          >
                            <Trash2 size={17} />
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={<Search size={30} />}
                title="No journeys found"
                description="Try another city or change the status filter."
              />
            )}
            <div className="pagination">
              <span>
                {filtered.length}{" "}
                {filtered.length === 1 ? "journey" : "journeys"} · Page{" "}
                {actualPage} of {pages}
              </span>
              <div>
                <button
                  className="icon-button"
                  aria-label="Previous page"
                  disabled={actualPage <= 1}
                  onClick={() => setPage(actualPage - 1)}
                >
                  <ChevronLeft size={17} />
                </button>
                <button
                  className="icon-button"
                  aria-label="Next page"
                  disabled={actualPage >= pages}
                  onClick={() => setPage(actualPage + 1)}
                >
                  <ChevronRight size={17} />
                </button>
              </div>
            </div>
          </>
        )
      )}
      {deleteId && (
        <Modal
          title="Let this journey go?"
          onClose={() => {
            if (!deleting) setDeleteId("");
          }}
        >
          <p className="modal-description">
            This will delete the saved trip from your backend. You can always
            plan a new adventure.
          </p>
          <div className="modal-actions">
            <button
              className="button"
              disabled={deleting}
              onClick={() => setDeleteId("")}
            >
              Keep my trip
            </button>
            <button
              className="button danger"
              disabled={deleting}
              onClick={deleteTrip}
            >
              <Trash2 size={15} />
              {deleting ? "Deleting…" : "Delete trip"}
            </button>
          </div>
        </Modal>
      )}
      {toast && <Toast message={toast} onClose={() => setToast("")} />}
    </div>
  );
}
