import type { ReactNode } from 'react';
const paths = {
  route: 'M6 5a2 2 0 1 0 0 .1M18 17a2 2 0 1 0 0 .1M7 16l2-5 5 1 4-6',
  pin:'M19 10c0 5-7 11-7 11S5 15 5 10a7 7 0 1 1 14 0ZM12 7a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5Z',
  car:'M3 12l2-6h14l2 6v6H3v-6Zm0 0h18M6 15h2m8 0h2M5 18v2m14-2v2',
  receipt:'M6 3h12v18l-3-2-3 2-3-2-3 2V3Zm3 5h6m-6 4h6',
  shield:'M12 2l8 4v6c0 4-5 8-8 10-3-2-8-6-8-10V6l8-4Zm-4 10 3 3 5-6'
};
export function Pictogram({kind}: {kind: keyof typeof paths}) {
  return <svg width="26" height="26" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinejoin="round" strokeLinecap="round"><path d={paths[kind]}/></svg>;
}
export function FeatureCard({kind,title,children}: {kind: keyof typeof paths; title:string; children:ReactNode}) {
  return <article className="rd-card"><span className="rd-icon"><Pictogram kind={kind}/></span><h3>{title}</h3><p>{children}</p></article>;
}
export function PublicPage({title,intro,children}: {title:string;intro:string;children:ReactNode}) {
  return <main className="rd-page"><header><h1>{title}</h1><p>{intro}</p></header>{children}</main>;
}
