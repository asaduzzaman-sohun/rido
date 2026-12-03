import Link from 'next/link';
import { FeatureCard, Pictogram } from '../components/PublicElements';
import QuickFareWidget from '../components/QuickFareWidget';

const METRICS = [
  ['< 4 min', 'Avg. nearby driver ETA'],
  ['4.9 ★', 'Two-way verified ratings'],
  ['BDT 65', 'Transparent base fare'],
  ['24/7', 'Live GPS & SOS safety'],
];

const TESTIMONIALS = [
  {
    quote:
      'I see the exact fare and how close my driver is before I even confirm. Morning commutes from Dhanmondi to Gulshan feel effortless now.',
    name: 'Nusrat Jahan',
    meta: 'Daily Rider · Dhanmondi → Gulshan',
    rating: '★★★★★',
  },
  {
    quote:
      'Geo-based dispatch sends me nearby pickups first, so I waste far less fuel driving empty. My daily and weekly earnings are always clear.',
    name: 'Kamrul Hasan',
    meta: 'Verified Driver · 340+ trips',
    rating: '★★★★★',
  },
  {
    quote:
      'Having my emergency contact one tap away on the active ride screen gives my family peace of mind during late airport pickups.',
    name: 'Tanvir Ahmed',
    meta: 'Rider · Banani → Airport',
    rating: '★★★★★',
  },
];

export default function Home() {
  return (
    <main className="rd-home">
      <section className="rd-hero">
        <div className="rd-hero-copy">
          <div className="rd-city">
            <span /> Dhaka, Bangladesh
          </div>
          <h1>
            Your city.
            <br />
            <em>Your ride.</em>
          </h1>
          <p>
            From a morning pickup in Dhanmondi to an evening in Gulshan, book a
            ride with upfront fares, nearby GPS matching, and verified drivers.
          </p>
          <div className="rd-actions">
            <Link className="rd-button rd-bright" href="/dashboard">
              Book a ride
            </Link>
            <Link className="rd-textlink" href="/drive">
              Drive with Rido
            </Link>
          </div>
        </div>
        <figure className="rd-hero-image">
          <img
            src="/images/dhaka-ride.jpg"
            alt="A silver sedan on a sunlit, tree-lined street in Dhaka"
            fetchPriority="high"
          />
          <figcaption>
            <span className="rd-route-icon">
              <Pictogram kind="route" />
            </span>
            <span>
              <small>City route · ~18 min</small>
              Dhanmondi to Gulshan
            </span>
          </figcaption>
        </figure>
      </section>

      <section className="rd-metrics" aria-label="Platform highlights">
        {METRICS.map(([value, label]) => (
          <div key={label} className="rd-metric">
            <strong>{value}</strong>
            <span>{label}</span>
          </div>
        ))}
      </section>

      <QuickFareWidget />

      <section className="rd-journey">
        <div className="rd-section-head">
          <h2>From request to arrival.</h2>
          <Link className="rd-textlink" href="/features">
            Explore features
          </Link>
        </div>
        <div className="rd-grid">
          <FeatureCard kind="pin" title="Choose your route">
            Enter a pickup and destination, see nearby drivers in real time, and
            lock in your BDT fare before requesting.
          </FeatureCard>
          <FeatureCard kind="car" title="Meet your driver">
            Follow live GPS updates and a step-by-step trip tracker from
            acceptance and pickup all the way to drop-off.
          </FeatureCard>
          <FeatureCard kind="receipt" title="Rate & keep trip records">
            Leave two-way ratings after every completed trip, inspect full
            timelines, and export your ride history anytime.
          </FeatureCard>
        </div>
      </section>

      <section className="rd-testimonials" aria-labelledby="rd-stories-heading">
        <div className="rd-section-head">
          <h2 id="rd-stories-heading">Trusted across Dhaka.</h2>
          <span className="rd-tag">Riders & drivers</span>
        </div>
        <div className="rd-grid">
          {TESTIMONIALS.map((t) => (
            <article key={t.name} className="rd-quote-card">
              <span className="rd-stars" aria-label="5 out of 5 stars">
                {t.rating}
              </span>
              <p>“{t.quote}”</p>
              <footer>
                <strong>{t.name}</strong>
                <small>{t.meta}</small>
              </footer>
            </article>
          ))}
        </div>
      </section>

      <section className="rd-driver-panel">
        <div>
          <h2>Take the driver’s seat.</h2>
          <p>
            Go online when you’re ready, get matched with nearby requests first,
            and track your daily and monthly earnings.
          </p>
        </div>
        <Link className="rd-button" href="/drive">
          Explore driving
        </Link>
      </section>

      <section className="rd-safety">
        <Pictogram kind="shield" />
        <div>
          <h2>Safety on the way.</h2>
          <p>
            Save a trusted contact and find emergency SOS actions right on your
            active ride screen.
          </p>
        </div>
        <Link className="rd-textlink" href="/faq">
          Read the safety FAQ
        </Link>
      </section>

      <section className="rd-help">
        <h2>Have a question?</h2>
        <p>Find answers about fares, cancellations and driver approval.</p>
        <Link className="rd-button" href="/faq">
          Visit the help centre
        </Link>
      </section>
    </main>
  );
}
