'use client';

import {useState} from 'react';
import Link from 'next/link';
import {PublicPage} from '../../components/PublicElements';

const answers=[
['How do I request a ride?','Sign in as a rider, enter your pickup and destination, review the fare estimate and send your request.'],
['Can I cancel my request?','Open the active trip in your dashboard. The cancel action appears while your request is eligible for cancellation.'],
['Where do I find my fare and past rides?','Check the estimate in the booking form. Your ride history keeps the details of your trips, including fares and statuses.'],
['How does driver approval work?','Register with the Driver role. Once an administrator approves your account, you can switch online and receive requests.'],
['What can I do while offline as a driver?','Your profile, earnings and ride history remain available. Switch online when you are ready to receive requests.'],
['Where are the safety options?','During an active trip, open SOS to see available emergency actions. Add a trusted contact to your profile beforehand and allow location access when you want to share your position.']
];
export default function FAQ(){const [term,setTerm]=useState('');const matches=answers.filter(row=>row.join(' ').toLowerCase().includes(term.trim().toLowerCase()));return <PublicPage title="How can we help?" intro="Search questions about booking, driving and staying safe on the road."><div className="rd-narrow"><label className="rd-field">Search questions<input type="search" value={term} onChange={e=>setTerm(e.target.value)} placeholder="Try fares or cancellation"/></label><div className="rd-faq">{matches.map(([q,a])=><details key={q}><summary>{q}</summary><p>{a}</p></details>)}{!matches.length&&<p role="status">No matching questions. Try another search or <Link href="/contact">contact us</Link>.</p>}</div></div></PublicPage>}
