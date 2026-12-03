import Link from 'next/link';
import { FeatureCard, Pictogram } from '../components/PublicElements';

export default function Home() {
  return <main className="rd-home">
    <section className="rd-hero"><div className="rd-hero-copy">
      <div className="rd-city"><span/> Dhaka, Bangladesh</div>
      <h1>Your city.<br/><em>Your ride.</em></h1>
      <p>From a morning pickup in Dhanmondi to an evening in Gulshan, book a ride that fits your day.</p>
      <div className="rd-actions"><Link className="rd-button rd-bright" href="/dashboard">Book a ride</Link><Link className="rd-textlink" href="/drive">Drive with Rido</Link></div>
    </div><figure className="rd-hero-image"><img src="/images/dhaka-ride.jpg" alt="A silver sedan on a sunlit, tree-lined street in Dhaka" fetchPriority="high"/><figcaption><span className="rd-route-icon"><Pictogram kind="route"/></span><span><small>City route</small>Dhanmondi to Gulshan</span></figcaption></figure></section>
    <section className="rd-journey"><div className="rd-section-head"><h2>From request to arrival.</h2><Link className="rd-textlink" href="/features">Explore features</Link></div><div className="rd-grid">
      <FeatureCard kind="pin" title="Choose your route">Enter a pickup and destination. Review your fare estimate before requesting a driver.</FeatureCard>
      <FeatureCard kind="car" title="Meet your driver">See who accepts your request and follow your ride as it moves from pickup to arrival.</FeatureCard>
      <FeatureCard kind="receipt" title="Keep your trip details">Open your ride history to see fares, driver details and the timeline of each trip.</FeatureCard>
    </div></section>
    <section className="rd-driver-panel"><div><h2>Take the driver’s seat.</h2><p>Go online when you’re ready, choose your requests and keep track of your earnings.</p></div><Link className="rd-button" href="/drive">Explore driving</Link></section>
    <section className="rd-safety"><Pictogram kind="shield"/><div><h2>Safety on the way.</h2><p>Save a trusted contact and find emergency actions on your active ride screen.</p></div><Link className="rd-textlink" href="/faq">Read the safety FAQ</Link></section>
    <section className="rd-help"><h2>Have a question?</h2><p>Find answers about fares, cancellations and driver approval.</p><Link className="rd-button" href="/faq">Visit the help centre</Link></section>
  </main>;
}
