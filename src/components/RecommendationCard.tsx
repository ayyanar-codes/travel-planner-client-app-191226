import {
  ArrowRight,
  Bus,
  Check,
  Clock3,
  Compass,
  Plane,
  Sparkles,
  TrainFront,
} from "lucide-react";
import type { Recommendation, Trip } from "../types/schemas";
import { formatPrice } from "./ui";

export function RecommendationCard({
  option,
  trip,
  selected,
  compared,
  comparisonEnabled,
  saving,
  onCompare,
  onSelect,
}: {
  option: Recommendation;
  trip: Trip;
  selected: boolean;
  compared: boolean;
  comparisonEnabled: boolean;
  saving: boolean;
  onCompare: () => void;
  onSelect: () => void;
}) {
  const Icon =
    option.mode === "train"
      ? TrainFront
      : option.mode === "bus"
        ? Bus
        : option.mode === "flight"
          ? Plane
          : Compass;
  return (
    <article
      className={`recommendation-card ${option.preferred ? "preferred-option" : ""} ${selected ? "selected-option" : ""}`}
    >
      {option.preferred && (
        <div className="preferred-ribbon">
          <Sparkles size={13} /> YOUR PLANNER’S PICK
        </div>
      )}
      <div className="recommendation-top">
        <span className="transport-icon">
          <Icon size={23} strokeWidth={1.6} />
        </span>
        <div>
          <h3>{option.name}</h3>
          {option.operator && <p>{option.operator}</p>}
        </div>
        {comparisonEnabled && (
          <label className="compare-check">
            <input type="checkbox" checked={compared} onChange={onCompare} />{" "}
            Compare
          </label>
        )}
      </div>
      <div className="journey-visual">
        <div>
          <strong>{option.departure || "Time not provided"}</strong>
          <span>{option.departure_location || trip.trip_summary.origin}</span>
        </div>
        <div className="journey-connection">
          {option.duration && (
            <span>
              <Clock3 size={12} /> {option.duration}
            </span>
          )}
          <div>
            <i />
            <span />
            <Icon size={15} />
            <span />
            <i />
          </div>
        </div>
        <div>
          <strong>{option.arrival || "Time not provided"}</strong>
          <span>
            {option.arrival_location || trip.trip_summary.destination}
          </span>
        </div>
      </div>
      {(option.reason || option.suitability) && (
        <div className="recommendation-reason">
          <Sparkles size={15} />
          <div>
            {option.reason && <p>{option.reason}</p>}
            {option.suitability && <small>{option.suitability}</small>}
          </div>
        </div>
      )}
      <div className="recommendation-bottom">
        <div className="option-price">
          <strong>{formatPrice(option.price, option.currency)}</strong>
          {option.availability && <span>{option.availability}</span>}
        </div>
        <button
          className={`button ${selected ? "selected-button" : "primary"}`}
          disabled={saving || selected}
          onClick={onSelect}
        >
          {selected ? (
            <>
              <Check size={16} /> Selected
            </>
          ) : saving ? (
            "Saving…"
          ) : (
            <>
              Choose this option <ArrowRight size={15} />
            </>
          )}
        </button>
      </div>
    </article>
  );
}
