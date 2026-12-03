import Link from 'next/link';
import { FeatureCard, PublicPage } from '../../components/PublicElements';

export const metadata={title:'Drive with Rido'};
export default function Drive(){return <PublicPage title="Drive with Rido." intro="Manage your availability and see your earnings in one dashboard. Start by creating a driver account."><div className="rd-grid">
<FeatureCard kind="receipt" title="Create your profile">Choose Driver when registering and add your contact and vehicle details.</FeatureCard>
<FeatureCard kind="car" title="Go online">Once your account is approved, switch online to see available trips and choose a request.</FeatureCard>
<FeatureCard kind="route" title="Complete a journey">Mark each stage of a ride as it happens. Your completed trips appear in earnings and ride history.</FeatureCard></div><div className="rd-actions"><Link className="rd-button rd-bright" href="/register?role=driver">Register as a driver</Link><Link className="rd-textlink" href="/login">Driver login</Link></div></PublicPage>}
