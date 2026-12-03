'use client';

import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useState, type ReactNode } from 'react';
import '../app/public.css';

const links = [['Ride', '/'], ['Drive', '/drive'], ['Features', '/features'], ['About', '/about'], ['Help', '/faq'], ['Contact', '/contact']];
export function Brand() {
  return <Link className="rd-brand" href="/" aria-label="Rido home"><i aria-hidden="true">◒</i>rido<span>.</span></Link>;
}
export default function SiteShell({children}: {children: ReactNode}) {
  const pathname = usePathname();
  const [menuPath, setMenuPath] = useState<string | null>(null);
  const menu = menuPath === pathname;
  const [signedIn, setSignedIn] = useState(false);
  useEffect(() => {
    function sync() { setSignedIn(Boolean(localStorage.getItem('rido.token'))); }
    sync();
    window.addEventListener('storage', sync);
    window.addEventListener('rido-auth', sync);
    return () => {
      window.removeEventListener('storage', sync);
      window.removeEventListener('rido-auth', sync);
    };
  }, [pathname]);
  return <><a className="rd-skip" href="#rd-content">Skip to content</a><header className="rd-header"><div className="rd-nav-wrap"><Brand/>
    <nav id="rd-nav" aria-label="Main navigation" className={menu?'rd-nav rd-open':'rd-nav'}>{links.map(([title,href])=><Link key={href} href={href} aria-current={pathname===href?'page':undefined} onClick={()=>setMenuPath(null)}>{title}</Link>)}</nav>
    <div className="rd-nav-cta">{signedIn?<Link className="rd-button" href="/dashboard">Dashboard</Link>:<><Link className="rd-login" href="/login">Log in</Link><Link className="rd-button" href="/register">Sign up</Link></>}
    <button className="rd-menu" aria-label={menu?'Close menu':'Open menu'} aria-expanded={menu} aria-controls="rd-nav" onClick={()=>setMenuPath(menu?null:pathname)}>☰</button></div>
  </div></header><div id="rd-content">{children}</div><footer className="rd-footer"><Brand/><p>Ride booking in Dhaka, Bangladesh</p><div><Link href="/about">About Rido</Link><Link href="/faq">Help centre</Link><Link href="/contact">Contact</Link></div></footer></>;
}
