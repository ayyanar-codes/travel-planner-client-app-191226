import {
  ArrowRight,
  Compass,
  Heart,
  Map,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Link } from "react-router-dom";
import { useConfig } from "../hooks/useConfig";

export function About() {
  const { config } = useConfig();
  return (
    <div className="content-page about-page">
      <div className="page-heading">
        <div>
          <span className="eyebrow">A LITTLE ABOUT US</span>
          <h1>
            For the way you want to go<span className="coral-text">.</span>
          </h1>
          <p>
            A thoughtful travel companion, from that first idea to your next
            adventure.
          </p>
        </div>
      </div>
      <section className="about-hero">
        <span className="about-compass">
          <Compass size={64} strokeWidth={1} />
        </span>
        <span className="eyebrow">MEET ROAM</span>
        <h2>
          There’s a whole world out there.
          <br />
          Let’s make a little more of it yours.
        </h2>
        <p>
          Good travel planning makes room for what matters. Roam brings your
          journey details, travel options, itinerary, and useful guidance
          together in one calm, considered space.
        </p>
        {config.features.tripPlanning && (
          <Link to="/" className="button primary">
            Let’s plan something <ArrowRight size={17} />
          </Link>
        )}
      </section>
      <div className="about-values">
        {[
          {
            icon: Heart,
            title: "Thoughtfully yours",
            text: "Your dates, your comfort, your kind of journey. Start with the details that matter to you.",
          },
          {
            icon: Map,
            title: "Everything in its place",
            text: "Compare options side by side, follow a clear itinerary, and keep useful travel guidance close.",
          },
          {
            icon: ShieldCheck,
            title: "A little more confidence",
            text: "Travel information comes from your connected service. Missing details stay clear, and selecting an option never makes a booking.",
          },
        ].map((value) => (
          <article key={value.title}>
            <span className="section-icon">
              <value.icon size={23} />
            </span>
            <h3>{value.title}</h3>
            <p>{value.text}</p>
          </article>
        ))}
      </div>
      <div className="about-service">
        <div className="panel-heading">
          <span className="section-icon">
            <Sparkles size={21} />
          </span>
          <div>
            <h2>Your connected travel planner</h2>
            <p>{config.agent.description}</p>
          </div>
        </div>
        <dl>
          <div>
            <dt>Planner</dt>
            <dd>{config.agent.name}</dd>
          </div>
          <div>
            <dt>Provider</dt>
            <dd>{config.agent.provider}</dd>
          </div>
          <div>
            <dt>Model</dt>
            <dd>{config.agent.model}</dd>
          </div>
          <div>
            <dt>Workspace</dt>
            <dd>{config.app.environment}</dd>
          </div>
        </dl>
        <p>
          Travel planning happens through your connected backend. Planner
          settings are managed by your service administrator.
        </p>
        {config.app.environment === "demo" && (
          <div className="sample-notice">
            This is a demo workspace. The local sample API provides illustrative
            responses to help you explore the app. It does not search, book, or
            check real transport services.
          </div>
        )}
      </div>
    </div>
  );
}
