import Link from "next/link";
export default function LegacyAnalyzePage(){return <section className="nv-empty"><h1>Explore a broadcast game</h1><p>Analysis is available inside every live or archived game.</p><Link prefetch={false} className="nv-primary" href="/">Live broadcasts</Link><Link prefetch={false} href="/archive">Browse the archive</Link></section>}
