import { FeatureCard, PublicPage } from '../../components/PublicElements';

export const metadata={title:'About | Rido'};
export default function About(){return <PublicPage title="Built around Dhaka." intro="Rido is a ride-booking project for everyday journeys across the city. Our aim is to make the details of a trip clear from the first request to the final fare."><section><h2>The people behind a ride</h2><div className="rd-grid">
<FeatureCard kind="pin" title="Rider experience">The rider experience team focuses on clear pickup details, fare estimates and accessible trip information.</FeatureCard>
<FeatureCard kind="car" title="Driver operations">Driver operations looks after onboarding, vehicle information and the tools drivers use to manage requests.</FeatureCard>
<FeatureCard kind="shield" title="Platform operations">Platform operations oversees account access, trip visibility and support for riders and drivers.</FeatureCard></div></section></PublicPage>}
