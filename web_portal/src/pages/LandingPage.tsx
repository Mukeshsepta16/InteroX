import React, { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight, Sparkles, ScanSearch, Paintbrush, FolderKanban, CalendarCheck,
  FileSpreadsheet, IndianRupee, Image as ImageIcon, Smartphone, ShieldCheck,
  Menu, X, Check, Palette, Ruler, Lightbulb,
} from 'lucide-react';
import { homeFor, useAuth } from '../context/AuthContext';
import { GoogleSignInButton, googleEnabled } from '../components/GoogleSignInButton';

const NAV = [
  { href: '#features', label: 'Features' },
  { href: '#how', label: 'How it works' },
  { href: '#team', label: 'For your team' },
  { href: '#mobile', label: 'Mobile app' },
];

const FEATURES = [
  { icon: ScanSearch, title: 'AI room analysis', text: "Upload a real room photo. We separate ceiling, walls and floor, spot windows and objects, read the colour palette and score photo quality." },
  { icon: Paintbrush, title: 'Gemini AI redesign', text: 'Transform your uploaded room photo with AI-generated furniture, decor, lighting and finishes while aiming to preserve the original room layout and camera angle.' },
  { icon: FileSpreadsheet, title: 'Area-based quotations', text: 'Consistent, area-based cost estimates with an economy alternative when a design runs over budget. Send and track approvals.' },
  { icon: FolderKanban, title: 'Project tracking', text: 'Follow every project from enquiry to handover, with designers and technicians working off the same board.' },
  { icon: CalendarCheck, title: 'Bookings & services', text: 'Site visits, consultations and service appointments in one schedule, with status updates the customer can see.' },
  { icon: IndianRupee, title: 'Invoices & payments', text: 'Raise invoices, record payments and keep finance reports in step with the work actually delivered.' },
];

const STEPS = [
  { n: '01', title: 'Capture the room', text: 'Customers photograph their space in the InterioX mobile app, or staff upload on their behalf.' },
  { n: '02', title: 'Analyse and design', text: 'Room analysis and Gemini-powered redesign concepts give the designer a concrete starting point.' },
  { n: '03', title: 'Quote and book', text: 'Turn the chosen design into a quotation, get approval, and schedule site work.' },
  { n: '04', title: 'Deliver and showcase', text: 'Track the project to completion, invoice, and publish finished work to your portfolio.' },
];

const ROLES = [
  { name: 'Admins', text: 'Dashboards, reports, finance, users and catalog control.' },
  { name: 'Interior designers', text: 'AI Room Studio, quotations, catalog and project work.' },
  { name: 'Technicians', text: 'Assigned projects, bookings and on-site updates.' },
  { name: 'Customer support', text: 'Tickets, customer records and follow-ups.' },
];

export const LandingPage: React.FC = () => {
  const { user, loginWithGoogle } = useAuth();
  const navigate = useNavigate();
  const [googleError, setGoogleError] = useState('');
  const [googleLoading, setGoogleLoading] = useState(false);
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 16);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleGoogle = async (credential: string) => {
    setGoogleError('');
    setGoogleLoading(true);
    try {
      const u = await loginWithGoogle(credential);
      navigate(homeFor(u.role), { replace: true });
    } catch (err: any) {
      setGoogleError(
        err.response?.data?.message ||
          (err.code === 'ERR_NETWORK' ? 'Cannot reach the server. Is the backend running?' : err.message) ||
          'Google sign-in failed'
      );
    } finally {
      setGoogleLoading(false);
    }
  };

  const portalHref = user ? homeFor(user.role) : '/login';
  const portalLabel = user ? (user.role === 'customer' ? 'My account' : 'Open portal') : 'Sign in';

  return (
    <div className="min-h-screen bg-[#F7F4EF] text-[#242424] scroll-smooth">
      {googleError && (
        <div role="alert" className="fixed top-20 left-1/2 -translate-x-1/2 z-50 max-w-md w-[calc(100%-2rem)] p-3 rounded-xl bg-red-50 border border-red-200 text-sm text-red-700 flex items-start justify-between gap-3 shadow">
          <span>{googleError}</span>
          <button onClick={() => setGoogleError('')} aria-label="Dismiss" className="font-medium">×</button>
        </div>
      )}

      {/* Header */}
      <header className={`fixed top-0 inset-x-0 z-40 transition ${scrolled || open ? 'bg-[#F7F4EF]/95 backdrop-blur border-b border-black/5' : 'bg-transparent'}`}>
        <div className="max-w-6xl mx-auto px-5 h-16 flex items-center justify-between">
          <a href="#top" className="text-2xl font-serif tracking-wide">
            Interio<span className="text-[#B89B72]">X</span>
          </a>
          <nav className="hidden md:flex items-center gap-8 text-sm text-[#555]">
            {NAV.map(n => (
              <a key={n.href} href={n.href} className="hover:text-[#242424] transition">{n.label}</a>
            ))}
          </nav>
          <div className="hidden md:flex items-center gap-3">
            {!user && (
              <Link to="/login" className="px-3 py-2 text-sm text-[#555] hover:text-[#242424] transition">Sign in</Link>
            )}
            <Link to={user ? portalHref : '/register'} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[#242424] text-white text-sm font-medium hover:bg-[#363636] transition">
              {user ? portalLabel : 'Get started'} <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <button className="md:hidden p-2 -mr-2" aria-label="Toggle menu" onClick={() => setOpen(o => !o)}>
            {open ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>
        {open && (
          <div className="md:hidden px-5 pb-5 space-y-1">
            {NAV.map(n => (
              <a key={n.href} href={n.href} onClick={() => setOpen(false)} className="block py-2.5 text-sm text-[#555]">{n.label}</a>
            ))}
            {!user && (
              <Link to="/login" className="block py-2.5 text-sm text-[#555]">Sign in</Link>
            )}
            <Link to={user ? portalHref : '/register'} className="mt-2 flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-[#242424] text-white text-sm font-medium">
              {user ? portalLabel : 'Get started'} <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        )}
      </header>

      {/* Hero */}
      <section id="top" className="relative pt-32 pb-20 md:pt-40 md:pb-28 overflow-hidden">
        <div aria-hidden className="absolute -top-32 -right-32 w-[520px] h-[520px] rounded-full bg-[#B89B72]/20 blur-3xl" />
        <div aria-hidden className="absolute -bottom-40 -left-24 w-[420px] h-[420px] rounded-full bg-[#B89B72]/10 blur-3xl" />
        <div className="relative max-w-6xl mx-auto px-5 grid md:grid-cols-2 gap-14 items-center">
          <div>
            <span className="inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium bg-white border border-[#B89B72]/30">
              <Sparkles className="w-3.5 h-3.5 text-[#B89B72]" /> AI-powered interior design platform
            </span>
            <h1 className="mt-6 text-4xl md:text-6xl font-serif leading-[1.1]">
              Design your space.<br />
              <span className="text-[#B89B72]">Visualise</span> your ideas.<br />
              Bring them to life.
            </h1>
            <p className="mt-6 text-lg text-[#666] max-w-lg">
              InterioX brings room analysis, Gemini AI-powered interior redesign, quotations, bookings and billing into a single studio platform, so your team spends less time on admin and more on design.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to={user ? portalHref : '/register'} className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#242424] text-white font-medium hover:bg-[#363636] transition">
                {user ? portalLabel : 'Create free account'} <ArrowRight className="w-4 h-4" />
              </Link>
              {user ? (
                <a href="#features" className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white border border-black/10 font-medium hover:border-[#B89B72] transition">
                  Explore features
                </a>
              ) : (
                <Link to="/login" className="inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-white border border-black/10 font-medium hover:border-[#B89B72] transition">
                  Sign in
                </Link>
              )}
            </div>
            {!user && googleEnabled && (
              <div className="mt-5 max-w-sm rounded-2xl border border-black/5 bg-white/70 p-4">
                <p className="mb-3 text-center text-xs text-[#777]">Or continue with Google</p>
                <div className={googleLoading ? 'pointer-events-none opacity-60' : ''}>
                  <GoogleSignInButton onCredential={handleGoogle} onError={setGoogleError} />
                </div>
              </div>
            )}
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-sm text-[#666]">
              {['Works on your own room photos', 'Secure sign-in for customers and staff', 'Web portal + mobile app'].map(t => (
                <span key={t} className="inline-flex items-center gap-1.5"><Check className="w-4 h-4 text-[#B89B72]" />{t}</span>
              ))}
            </div>
          </div>

          {/* Product preview (pure CSS/SVG, no external images) */}
          <div className="relative">
            <div className="rounded-3xl bg-white border border-black/5 shadow-xl p-4">
              <div className="flex items-center gap-1.5 mb-3 px-1">
                <span className="w-2.5 h-2.5 rounded-full bg-red-300" />
                <span className="w-2.5 h-2.5 rounded-full bg-amber-300" />
                <span className="w-2.5 h-2.5 rounded-full bg-emerald-300" />
                <span className="ml-3 text-[11px] text-[#999]">AI Room Studio</span>
              </div>
              <svg viewBox="0 0 400 260" className="w-full rounded-2xl" role="img" aria-label="Illustration of a room with a colour preview">
                <rect width="400" height="260" fill="#EFE8DC" />
                <rect width="400" height="40" fill="#F7F4EF" />
                <rect y="40" width="400" height="140" fill="#E4D6BF" />
                <rect x="0" y="40" width="130" height="140" fill="#B89B72" opacity=".55" />
                <rect y="180" width="400" height="80" fill="#C9A97C" />
                <rect x="250" y="62" width="100" height="70" rx="3" fill="#FBF9F5" stroke="#fff" strokeWidth="4" />
                <line x1="300" y1="62" x2="300" y2="132" stroke="#E4D6BF" strokeWidth="3" />
                <rect x="170" y="150" width="150" height="48" rx="10" fill="#242424" opacity=".85" />
                <rect x="180" y="132" width="130" height="28" rx="8" fill="#363636" />
                <rect x="28" y="70" width="70" height="50" rx="2" fill="#F7F4EF" opacity=".9" />
                <circle cx="63" cy="95" r="12" fill="#B89B72" />
                <ellipse cx="220" cy="235" rx="120" ry="14" fill="#000" opacity=".08" />
              </svg>
              <div className="mt-4 grid grid-cols-3 gap-3 text-center">
                {[
                  { icon: Palette, label: 'Palette' },
                  { icon: Ruler, label: 'Layout' },
                  { icon: Lightbulb, label: 'Lighting' },
                ].map(({ icon: Icon, label }) => (
                  <div key={label} className="rounded-xl bg-[#F7F4EF] py-3">
                    <Icon className="w-4 h-4 mx-auto text-[#B89B72]" />
                    <p className="mt-1 text-xs text-[#666]">{label}</p>
                  </div>
                ))}
              </div>
            </div>
            <div className="hidden md:block absolute -bottom-6 -left-6 bg-[#242424] text-white rounded-2xl px-5 py-4 shadow-lg">
              <p className="text-[11px] uppercase tracking-widest text-[#B89B72]">Quotation</p>
              <p className="text-lg font-serif mt-0.5">Estimated in seconds</p>
            </div>
          </div>
        </div>
      </section>

      {/* Features */}
      <section id="features" className="py-20 bg-white border-y border-black/5">
        <div className="max-w-6xl mx-auto px-5">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#B89B72]">Features</p>
            <h2 className="mt-3 text-3xl md:text-4xl font-serif">Everything a design studio runs on</h2>
            <p className="mt-4 text-[#666]">From the first photo to the final invoice, every step lives in one place.</p>
          </div>
          <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {FEATURES.map(({ icon: Icon, title, text }) => (
              <div key={title} className="rounded-2xl border border-black/5 bg-[#F7F4EF] p-6 hover:border-[#B89B72]/60 hover:-translate-y-0.5 transition">
                <div className="w-11 h-11 rounded-xl bg-white flex items-center justify-center border border-black/5">
                  <Icon className="w-5 h-5 text-[#B89B72]" />
                </div>
                <h3 className="mt-5 text-lg font-serif">{title}</h3>
                <p className="mt-2 text-sm text-[#666] leading-relaxed">{text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* How it works */}
      <section id="how" className="py-20">
        <div className="max-w-6xl mx-auto px-5">
          <p className="text-xs font-semibold uppercase tracking-widest text-[#B89B72]">How it works</p>
          <h2 className="mt-3 text-3xl md:text-4xl font-serif max-w-xl">From a photo to a finished home</h2>
          <div className="mt-12 grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {STEPS.map(s => (
              <div key={s.n} className="relative">
                <p className="text-5xl font-serif text-[#B89B72]/40">{s.n}</p>
                <h3 className="mt-3 text-lg font-serif">{s.title}</h3>
                <p className="mt-2 text-sm text-[#666] leading-relaxed">{s.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Team */}
      <section id="team" className="py-20 bg-[#242424] text-[#F7F4EF]">
        <div className="max-w-6xl mx-auto px-5 grid md:grid-cols-2 gap-12 items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-[#B89B72]">For your team</p>
            <h2 className="mt-3 text-3xl md:text-4xl font-serif">The right tools for every role</h2>
            <p className="mt-4 text-white/70">
              Staff see only what their role needs. Staff accounts are created by your Super Admin; customers can sign up themselves.
            </p>
            <Link to={portalHref} className="mt-8 inline-flex items-center gap-2 px-6 py-3.5 rounded-xl bg-[#B89B72] text-[#242424] font-semibold hover:brightness-110 transition">
              {portalLabel} <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid sm:grid-cols-2 gap-4">
            {ROLES.map(r => (
              <div key={r.name} className="rounded-2xl bg-white/5 border border-white/10 p-5">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-4 h-4 text-[#B89B72]" />
                  <h3 className="font-medium">{r.name}</h3>
                </div>
                <p className="mt-2 text-sm text-white/65">{r.text}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Mobile */}
      <section id="mobile" className="py-20">
        <div className="max-w-6xl mx-auto px-5 grid md:grid-cols-2 gap-12 items-center">
          <div className="order-2 md:order-1 grid grid-cols-2 gap-4">
            {[
              { icon: Smartphone, t: 'Scan your room' },
              { icon: Sparkles, t: 'Preview designs' },
              { icon: CalendarCheck, t: 'Book a visit' },
              { icon: ImageIcon, t: 'Browse portfolio' },
            ].map(({ icon: Icon, t }) => (
              <div key={t} className="rounded-2xl bg-white border border-black/5 p-6 text-center">
                <Icon className="w-6 h-6 mx-auto text-[#B89B72]" />
                <p className="mt-3 text-sm font-medium">{t}</p>
              </div>
            ))}
          </div>
          <div className="order-1 md:order-2">
            <p className="text-xs font-semibold uppercase tracking-widest text-[#B89B72]">Customer mobile app</p>
            <h2 className="mt-3 text-3xl md:text-4xl font-serif">Your customers, in their pocket</h2>
            <p className="mt-4 text-[#666]">
              Customers use the InterioX mobile app to photograph a room, preview design ideas, request quotations and book services. Everything they do lands straight in your portal.
            </p>
            <p className="mt-4 text-sm text-[#777]">Use the same account on the web to follow your projects, quotations and bookings.</p>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="pb-20">
        <div className="max-w-6xl mx-auto px-5">
          <div className="rounded-3xl bg-white border border-black/5 px-8 py-14 text-center">
            <h2 className="text-3xl md:text-4xl font-serif">Ready to get started?</h2>
            <p className="mt-3 text-[#666]">Create an account to follow your project, or sign in to manage the studio.</p>
            <div className="mt-8 flex flex-wrap justify-center gap-3">
              <Link to={user ? portalHref : '/register'} className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-[#242424] text-white font-medium hover:bg-[#363636] transition">
                {user ? portalLabel : 'Create free account'} <ArrowRight className="w-4 h-4" />
              </Link>
              {!user && (
                <Link to="/login" className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-white border border-black/10 font-medium hover:border-[#B89B72] transition">
                  Sign in
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-black/5 py-8">
        <div className="max-w-6xl mx-auto px-5 flex flex-col sm:flex-row items-center justify-between gap-3 text-sm text-[#777]">
          <span className="font-serif text-lg text-[#242424]">Interio<span className="text-[#B89B72]">X</span></span>
          <span>&copy; {new Date().getFullYear()} InterioX. All rights reserved.</span>
        </div>
      </footer>
    </div>
  );
};

export default LandingPage;
