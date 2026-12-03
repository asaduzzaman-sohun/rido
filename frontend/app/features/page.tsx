import { FeatureCard, PublicPage } from '../../components/PublicElements';

export const metadata={title:'Features | Rido'};
export default function Features(){return <PublicPage title="Inside Rido." intro="See how riders, drivers and administrators use the platform throughout a trip."><div className="rd-grid">
<FeatureCard kind="pin" title="For riders">Choose pickup and destination, check your fare, request a ride and follow its status. Revisit a completed trip or cancel an eligible request in your dashboard.</FeatureCard>
<FeatureCard kind="car" title="For drivers">Set availability, accept or reject requests, record pickups and complete trips. Review earnings and update your vehicle information.</FeatureCard>
<FeatureCard kind="shield" title="For administrators">Review driver approvals, manage account access and inspect trip records. Explore ride volume, driver activity and fare trends across the service.</FeatureCard>
</div></PublicPage>}
