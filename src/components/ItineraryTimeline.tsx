import { ArrowRight, Compass, MapPin } from "lucide-react";
import type { Trip } from "../types/schemas";
import { EmptyState, formatDate } from "./ui";

export function ItineraryTimeline({ trip }: { trip: Trip }) {
  if (!trip.itinerary.length)
    return (
      <EmptyState
        icon={<Compass size={30} />}
        title="A little room for the unexpected"
        description="The travel service hasn’t provided an itinerary for this trip."
      />
    );
  return (
    <section className="itinerary-panel">
      <div className="section-title-row">
        <div>
          <span className="eyebrow">ONE MOMENT AT A TIME</span>
          <h2>Your journey, beautifully mapped out</h2>
          <p>
            {formatDate(trip.trip_summary.travel_date)}
            {trip.trip_summary.return_date &&
              ` — ${formatDate(trip.trip_summary.return_date)}`}
          </p>
        </div>
        <span className="timeline-count">
          {trip.itinerary.length} moments <ArrowRight size={14} />
        </span>
      </div>
      <ol className="itinerary-timeline">
        {trip.itinerary.map((step, index) => (
          <li key={`${step.title}-${index}`}>
            <div className="timeline-time">
              <strong>{step.time || `0${index + 1}`.slice(-2)}</strong>
              {step.date && (
                <span>
                  {formatDate(step.date, { day: "numeric", month: "short" })}
                </span>
              )}
            </div>
            <span className="timeline-marker">
              {index === 0 || index === trip.itinerary.length - 1 ? (
                <MapPin size={15} />
              ) : (
                <span />
              )}
            </span>
            <div className="timeline-step">
              {step.type && (
                <span className="step-type">
                  {step.type.replaceAll("_", " ")}
                </span>
              )}
              <h3>{step.title}</h3>
              {step.description && <p>{step.description}</p>}
              {step.location && (
                <span className="step-location">
                  <MapPin size={13} />
                  {step.location}
                </span>
              )}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
