import { createContext, useContext, useEffect, useRef, useState, useCallback, type ReactNode, type FormEvent } from 'react';
import { Link, useNavigate, useRouterState } from '@tanstack/react-router';
import { ArrowRight, ChevronDown, Menu, LoaderCircle, Mail, Phone, Facebook, Linkedin, Twitter, MessageCircle, ShoppingCart } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import crest from "@/assets/cvsz-logo.png";
import { articles, cvszConnectAppUrl, validateSurgeon, verificationUnavailable, verifyVeterinarian, type VerifiedVeterinarian } from '@/lib/council';
import { paymentServices, type PaymentServiceId } from '@/lib/payments';

type ModalKind = 'verify' | 'contact' | 'complaint' | null;
const ModalContext = createContext<(kind: ModalKind) => void>(() => {});
export function useCouncilModal() { return useContext(ModalContext); }
const navigation = [
  { name: 'Home', to: '/' }, { name: 'About Us', to: '/about' }, { name: 'Our Professions', to: '/professions' },
  { name: 'News & Updates', to: '/news' }, { name: 'FAQ', to: '/faq' }, { name: 'Complaints', to: '/complaints' }, { name: 'Contact Us', to: '/contact' },
] as const;
const mainNavigation = navigation.filter(item => item.to !== '/news' && item.to !== '/faq' && item.to !== '/complaints');
const secondaryNavigation = [
  { name: 'Complaints', to: '/complaints' },
  { name: 'News & Updates', to: '/news' },
  { name: 'FAQs', to: '/faq' },
  { name: 'Privacy Policy', to: '/privacy-policy' },
  { name: 'Terms of Use', to: '/terms-of-use' },
] as const;

type PaymentCartContextValue = {
  cart: PaymentServiceId[];
  itemCount: number;
  persistenceError: string | null;
  addItem: (id: PaymentServiceId) => void;
  removeItem: (id: PaymentServiceId) => void;
};
const PaymentCartContext = createContext<PaymentCartContextValue>({
  cart: [],
  itemCount: 0,
  persistenceError: null,
  addItem: () => {},
  removeItem: () => {},
});

export function usePaymentCart() {
  return useContext(PaymentCartContext);
}

export function CouncilSite({ children }: { children: ReactNode }) {
  const [kind, setKind] = useState<ModalKind>(null);
  const [cart, setCart] = useState<PaymentServiceId[]>([]);
  const [cartReady, setCartReady] = useState(false);
  const [persistenceError, setPersistenceError] = useState<string | null>(null);
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem('cvsz-payment-cart');
      if (saved) {
        const parsed: unknown = JSON.parse(saved);
        if (!Array.isArray(parsed)) throw new Error('Stored cart is not a list.');
        const validItems = parsed.filter((id): id is PaymentServiceId =>
          paymentServices.some(service => service.id === id),
        );
        setCart([...new Set(validItems)]);
      }
    } catch {
      setPersistenceError('Your saved cart could not be loaded. You can continue by adding services again.');
    } finally {
      setCartReady(true);
    }
  }, []);
  useEffect(() => {
    if (!cartReady) return;
    try {
      window.localStorage.setItem('cvsz-payment-cart', JSON.stringify(cart));
    } catch {
      setPersistenceError('Your cart cannot be saved in this browser. Keep this page open while you check out.');
    }
  }, [cart, cartReady]);
  const paymentCart: PaymentCartContextValue = {
    cart,
    itemCount: cart.length,
    persistenceError,
    addItem: id => setCart(current => current.includes(id) ? current : [...current, id]),
    removeItem: id => setCart(current => current.filter(item => item !== id)),
  };
  return <PaymentCartContext.Provider value={paymentCart}><ModalContext.Provider value={setKind}><Header />{children}<Footer /><CouncilModal kind={kind} onClose={() => setKind(null)} /><WhatsAppWidget /></ModalContext.Provider></PaymentCartContext.Provider>;
}

function WhatsAppWidget() {
  return <a className="whatsapp-float" href="https://wa.me/263772347291" target="_blank" rel="noreferrer" aria-label="Chat with the Council on WhatsApp" title="Chat on WhatsApp"><MessageCircle aria-hidden="true" /></a>;
}

function Header() {
  const { itemCount } = usePaymentCart();
  const navigate = useNavigate();
  const openCart = () => navigate({ to: '/cart', search: { reference: undefined } });
  const isHome = useRouterState({ select: state => state.location.pathname === '/' });
  const [scrolled, setScrolled] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [practices, setPractices] = useState(false);
  const [paymentsOpen, setPaymentsOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const dropdown = useRef<HTMLDivElement>(null);
  const paymentsDropdown = useRef<HTMLDivElement>(null);
  const mobilePaymentsDropdown = useRef<HTMLDivElement>(null);
  const accountDropdown = useRef<HTMLDivElement>(null);
  const mobileAccountDropdown = useRef<HTMLDivElement>(null);
  const accountTrigger = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    const update = () => setScrolled(window.scrollY > 90);
    update(); window.addEventListener('scroll', update, { passive: true });
    return () => window.removeEventListener('scroll', update);
  }, []);
  useEffect(() => {
    const dismiss = (event: MouseEvent) => {
      if (!(event.target instanceof Node)) return;
      if (!dropdown.current?.contains(event.target)) setPractices(false);
      if (!paymentsDropdown.current?.contains(event.target) && !mobilePaymentsDropdown.current?.contains(event.target)) setPaymentsOpen(false);
      if (!accountDropdown.current?.contains(event.target) && !mobileAccountDropdown.current?.contains(event.target)) setAccountOpen(false);
    };
    document.addEventListener('click', dismiss); return () => document.removeEventListener('click', dismiss);
  }, []);
  return <>
    <div className="top-strip">
      <div className="top-strip-inner">
        <div className="top-contacts"><a href="mailto:registrar@cvsz.co.zw"><Mail />registrar@cvsz.co.zw</a><a href="mailto:admin@cvsz.co.zw"><Mail />admin@cvsz.co.zw</a><a href="tel:+2638644109886"><Phone />+263 8644 109 886</a></div>
        <nav className="secondary-nav" aria-label="Secondary navigation">
          {secondaryNavigation.map(item => <Link key={item.to} to={item.to}>{item.name}</Link>)}
        </nav>
        <div className="social-links" aria-label="Council contact and social channels">
          <span aria-label="Facebook profile link unavailable" title="Official Facebook link not published"><Facebook /></span>
          <span aria-label="LinkedIn profile link unavailable" title="Official LinkedIn link not published"><Linkedin /></span>
          <a href="https://wa.me/263772347291" target="_blank" rel="noreferrer" aria-label="WhatsApp the Council" title="WhatsApp"><MessageCircle /></a>
          <a href="mailto:registrar@cvsz.co.zw,admin@cvsz.co.zw" aria-label="Email the Council" title="Email"><Mail /></a>
          <span aria-label="Twitter profile link unavailable" title="Official Twitter link not published"><Twitter /></span>
        </div>
      </div>
    </div>
    <aside className="news-ticker" aria-label="Featured articles">
      <Link to="/news" className="news-ticker-label">Featured articles</Link>
      <div className="news-ticker-viewport">
        <div className="news-ticker-track">
          <div className="news-ticker-group">
            {articles.map(article => <Link key={article.slug} to="/news/$slug" params={{ slug: article.slug }} className="news-ticker-item"><span>{article.title}</span><span className="news-ticker-category">{article.category}</span></Link>)}
          </div>
          <div className="news-ticker-group" aria-hidden="true">
            {articles.map(article => <span key={article.slug} className="news-ticker-item"><span>{article.title}</span><span className="news-ticker-category">{article.category}</span></span>)}
          </div>
        </div>
      </div>
      <Link to="/news" className="news-ticker-all">All articles<ArrowRight /></Link>
    </aside>
    <header className={`site-header ${isHome ? 'home-header' : ''} ${scrolled ? 'scrolled' : ''}`}>
      <div className="header-inner">
        <Link to="/" className={`brand header-crest ${isHome && !scrolled ? '' : 'header-crest-contained'}`} aria-label="CVSZ home"><img src={crest} alt="Official CVSZ crest" width="150" height="150" /></Link>
        <div className="desktop-menu-container">
          <nav className="desktop-nav" aria-label="Main navigation">
            {mainNavigation.slice(0, 3).map(item => <Link key={item.to} to={item.to} activeOptions={{ exact: true }} className="nav-link">{item.name}</Link>)}
            <div className="relative" ref={dropdown} onKeyDown={event => { if (event.key === 'Escape') setPractices(false); }}>
              <Button variant="ghost" className="nav-link h-auto" aria-expanded={practices} aria-controls="practice-menu" onClick={() => setPractices(!practices)}>Veterinary Practices <ChevronDown className="size-3" /></Button>
              {practices && <div id="practice-menu" className="absolute left-0 top-full w-64 border border-border bg-background p-2 text-foreground shadow-lg">
                <Link to="/practices" className="block p-3 text-sm hover:bg-surface" onClick={() => setPractices(false)}>Practice standards</Link>
                <Link to="/practices" hash="registration" className="block p-3 text-sm hover:bg-surface" onClick={() => setPractices(false)}>Practice registration</Link>
                <Link to="/practices" hash="guidance" className="block p-3 text-sm hover:bg-surface" onClick={() => setPractices(false)}>Guidance for animal owners</Link>
              </div>}
            </div>
            <div className="relative" ref={paymentsDropdown} onKeyDown={event => {
              if (event.key === 'Escape') setPaymentsOpen(false);
            }}>
              <Button variant="ghost" className="nav-link h-auto" aria-expanded={paymentsOpen} aria-controls="payment-menu" onClick={() => setPaymentsOpen(value => !value)}>Payments<ChevronDown className="size-3" /></Button>
              {paymentsOpen && <PaymentMenu id="payment-menu" onAdd={() => { setPaymentsOpen(false); openCart(); }} />}
            </div>
            {mainNavigation.slice(3).map(item => <Link key={item.to} to={item.to} className="nav-link">{item.name}</Link>)}
          </nav>
            <div className="account-menu" ref={accountDropdown} onKeyDown={event => {
              if (event.key === 'Escape') {
                setAccountOpen(false);
                accountTrigger.current?.focus();
              }
            }}>
              <Button ref={accountTrigger} variant="gold" className="hidden shrink-0 rounded-full text-xs min-[981px]:inline-flex" aria-expanded={accountOpen} aria-controls="desktop-account-menu" onClick={() => setAccountOpen(value => !value)}>Login / Register<ChevronDown className="size-3" /></Button>
              {accountOpen && <div id="desktop-account-menu" className="account-dropdown"><AccountMenuOptions onNavigate={() => setAccountOpen(false)} /></div>}
            </div>
          <CartButton itemCount={itemCount} />
        </div>
        <Button variant="hero" size="icon" className="mobile-toggle border-0" aria-label="Open navigation" onClick={() => setMobile(true)}><Menu /></Button>
      </div>
    </header>
    <Dialog open={mobile} onOpenChange={value => { setMobile(value); if (!value) setAccountOpen(false); }}><DialogContent className="inset-y-0 left-auto right-0 h-svh max-h-svh w-[min(90vw,380px)] translate-x-0 translate-y-0 overflow-y-auto rounded-none bg-institution p-7 text-hero-foreground sm:rounded-none">
      <DialogTitle className="mt-6 flex items-center gap-3"><img src={crest} alt="CVSZ crest" width="50" height="50" />CVSZ</DialogTitle><DialogDescription className="sr-only">Council website navigation</DialogDescription>
      <nav className="flex flex-col" aria-label="Mobile navigation">{mainNavigation.slice(0, 3).map(item => <Link key={item.to} to={item.to} className="border-b border-hero-foreground/15 py-4" onClick={() => setMobile(false)}>{item.name}</Link>)}<Link to="/practices" className="border-b border-hero-foreground/15 py-4" onClick={() => setMobile(false)}>Veterinary Practices</Link>{mainNavigation.slice(3).map(item => <Link key={item.to} to={item.to} className="border-b border-hero-foreground/15 py-4" onClick={() => setMobile(false)}>{item.name}</Link>)}</nav>
      <div className="mobile-payments-menu" ref={mobilePaymentsDropdown}>
        <Button variant="ghost" className="mobile-menu-toggle" aria-expanded={paymentsOpen} aria-controls="mobile-payment-menu" onClick={() => setPaymentsOpen(value => !value)}>Payments<ChevronDown className="size-4" /></Button>
        {paymentsOpen && <PaymentMenu id="mobile-payment-menu" mobile onAdd={() => { setPaymentsOpen(false); setMobile(false); openCart(); }} />}
      </div>
      <div className="mobile-account-menu" ref={mobileAccountDropdown} onKeyDown={event => {
        if (event.key === 'Escape') setAccountOpen(false);
      }}>
        <Button variant="gold" size="lg" className="mt-8 w-full" aria-expanded={accountOpen} aria-controls="mobile-account-menu" onClick={() => setAccountOpen(value => !value)}>Login / Register<ChevronDown className="size-4" /></Button>
        {accountOpen && <div id="mobile-account-menu" className="account-dropdown mobile-account-dropdown"><AccountMenuOptions onNavigate={() => { setAccountOpen(false); setMobile(false); }} /></div>}
      </div>
      <div className="mobile-cart-action"><CartButton itemCount={itemCount} onClick={() => setMobile(false)} /></div>
    </DialogContent></Dialog>
    {itemCount > 0 && <div className="mobile-cart-float"><CartButton itemCount={itemCount} /></div>}
  </>;
}

function PaymentMenu({ id, mobile = false, onAdd }: { id: string; mobile?: boolean; onAdd: (id: PaymentServiceId) => void }) {
  const { cart, addItem } = usePaymentCart();
  return <div id={id} className={`payment-menu${mobile ? ' payment-menu-mobile' : ''}`}>
    {paymentServices.map(service => {
      const added = cart.includes(service.id);
      return <article className="payment-service" key={service.id}>
        <h3>{service.name}</h3>
        <p className="text-xs text-muted-foreground">Confirm fees in CVSZ Connect</p>
        <Button size="sm" variant={added ? 'outline' : 'gold'} disabled={added} onClick={() => { addItem(service.id); onAdd(service.id); }}>{added ? 'Added' : 'Add to cart'}</Button>
      </article>;
    })}
  </div>;
}

function CartButton({ itemCount, onClick }: { itemCount: number; onClick?: () => void }) {
  return <Button asChild variant="ghost" size="icon" className="cart-trigger">
    <Link to="/cart" search={{ reference: undefined }} aria-label={`Open cart${itemCount ? `, ${itemCount} ${itemCount === 1 ? 'item' : 'items'}` : ', empty'}`} onClick={onClick}>
    <ShoppingCart aria-hidden="true" />
    {itemCount > 0 && <span className="cart-count" aria-hidden="true">{itemCount}</span>}
    </Link>
  </Button>;
}

function AccountMenuOptions({ onNavigate }: { onNavigate: () => void }) {
  return <>
    <a href={cvszConnectAppUrl} className="account-option" onClick={onNavigate}><span className="account-option-title">Create account or sign in</span></a>
    <Link to="/vet-registration" className="account-option" onClick={onNavigate}><span className="account-option-title">Register As A Legal Vet</span><span className="account-option-note">A Registration Fee Will Be Required.</span></Link>
  </>;
}

export function PageBanner({ eyebrow, title, description }: { eyebrow: string; title: string; description: string }) {
  return <section className="page-banner"><div className="page-banner-inner"><div className="eyebrow text-accent">{eyebrow}</div><h1>{title}</h1><p className="max-w-2xl text-sm leading-7 text-hero-foreground/80">{description}</p></div></section>;
}

function CouncilModal({ kind, onClose }: { kind: ModalKind; onClose: () => void }) {
  const [state, setState] = useState<'form' | 'loading' | 'results' | 'not-found' | 'unavailable'>('form');
  const [name, setName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [results, setResults] = useState<VerifiedVeterinarian[]>([]);
  useEffect(() => { setState('form'); setName(''); setError(null); setResults([]); }, [kind]);
  useEffect(() => {
    if (state !== 'loading' || !kind || kind === 'verify') return;
    const timeout = window.setTimeout(() => setState('unavailable'), 2400);
    return () => window.clearTimeout(timeout);
  }, [state, kind]);
  const verify = kind === 'verify';
  const complaint = kind === 'complaint';
  const title = verify ? 'Verify a Veterinary Surgeon' : complaint ? 'Submit a Complaint' : 'Contact the Council';
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const validation = verify ? validateSurgeon(name) : name.trim() ? null : 'Please enter your full name.';
    if (validation) { setError(validation); return; }
    setError(null);
    if (verify) {
      setState('loading');
      try {
        const matches = await verifyVeterinarian(name);
        setResults(matches);
        setState(matches.length > 0 ? 'results' : 'not-found');
      } catch (verificationError) {
        setError(verificationError instanceof Error ? verificationError.message : verificationUnavailable);
        setState('unavailable');
      }
      return;
    }
    setState('loading');
  }
  return <Dialog open={kind !== null} onOpenChange={value => { if (!value) onClose(); }}><DialogContent className="max-h-[90svh] w-[calc(100%-32px)] max-w-lg overflow-y-auto p-7 sm:p-9">
    <div className="mb-2 flex size-14 items-center justify-center bg-surface">{verify ? <img src={crest} alt="CVSZ crest" width="48" height="48" className="size-12 object-contain" /> : <Mail className="text-primary" />}</div>
    <DialogTitle className="pr-4 text-2xl leading-8">{title}</DialogTitle>
    <DialogDescription>{verify ? 'Search by vet number, full or partial name, or the mobile number on the register.' : 'Share your details and the nature of your enquiry.'}</DialogDescription>
    {state === 'form' && <form onSubmit={submit}>
      <label className="form-label" htmlFor="council-name">{verify ? 'Vet Number, Full or Partial Name, or Mobile Number' : 'Your Full Name'} <span className="text-destructive">*</span></label>
      <input id="council-name" className="form-input" maxLength={120} value={name} onChange={e => { setName(e.target.value); setError(null); }} aria-required="true" aria-invalid={!!error} aria-describedby={error ? 'name-error' : undefined} autoComplete={verify ? 'off' : 'name'} placeholder={verify ? 'e.g. CVSZ/12345, Jane, or mobile number' : 'Enter your full name'} />
      {error && <p id="name-error" role="alert" className="mt-2 text-sm text-destructive">{error}</p>}
      {!verify && <><label className="form-label" htmlFor="enquiry-email">Email Address *</label><input id="enquiry-email" className="form-input" type="email" required autoComplete="email" placeholder="you@example.com" /><label className="form-label" htmlFor="enquiry-message">{complaint ? 'Details of your concern' : 'Your message'} *</label><textarea id="enquiry-message" className="form-input min-h-28" required maxLength={5000} /><p className="mt-3 text-xs leading-5 text-muted-foreground">Online submission is not yet enabled. These details are not saved or sent.</p></>}
      <Button type="submit" size="lg" className="mt-7 w-full">{verify ? 'Verify Surgeon' : 'Continue'}<ArrowRight /></Button>
    </form>}
    {state === 'loading' && <div role="status" aria-live="polite" className="py-10 text-center"><LoaderCircle className="mx-auto mb-5 size-10 animate-spin text-primary" /><p className="font-medium">{verify ? 'Verifying Vet, Please wait...' : 'Please wait...'}</p></div>}
    {verify && state === 'results' && <div aria-live="polite" className="mt-5 grid gap-4">
      <p role="status" className="text-sm leading-6">The following register match(es) have active membership and a current paid subscription:</p>
      {results.map(veterinarian => <article key={veterinarian.id} className="border border-border bg-surface p-4">
        <h3 className="font-medium">{veterinarian.full_name}</h3>
        <p className="mt-1 text-sm text-muted-foreground">Registration number: {veterinarian.registration_number}</p>
        <p className="mt-2 text-sm font-medium text-primary">Active — subscription current</p>
      </article>)}
      <p className="text-xs leading-5 text-muted-foreground">For official confirmation or if you cannot find the person you are checking, contact the Council.</p>
      <Button variant="outline" onClick={() => { setResults([]); setName(''); setState('form'); }}>Search again</Button>
    </div>}
    {verify && state === 'not-found' && <div className="mt-3 grid gap-4">
      <p role="status" className="border-l-2 border-accent bg-surface p-5 text-sm leading-7">No currently active registration with a current paid subscription matched this search. This does not confirm that the person is unregistered; contact the Council for official confirmation.</p>
      <div className="flex flex-wrap gap-3"><Button asChild><Link to="/contact" onClick={onClose}>Contact Us<ArrowRight /></Link></Button><Button variant="outline" onClick={() => { setName(''); setState('form'); }}>Search again</Button></div>
    </div>}
    {state === 'unavailable' && <div className="mt-3"><p role="status" className="border-l-2 border-accent bg-surface p-5 text-sm leading-7">{verify ? error : 'Online submission is not yet enabled. Your information has not been sent or saved. Please contact the Council directly.'}</p><div className="mt-6 flex flex-wrap gap-3"><Button asChild><Link to="/contact" onClick={onClose}>Contact Us<ArrowRight /></Link></Button><Button variant="outline" onClick={onClose}>Close</Button></div></div>}
  </DialogContent></Dialog>;
}

function Footer() {
  const open = useCouncilModal();
  return <footer className="site-footer"><div className="section-wrap pb-8 pt-16"><div className="grid gap-10 md:grid-cols-[1.6fr_1fr_1fr]">
    <div><Link to="/" className="brand"><img src={crest} alt="Official CVSZ crest" width="150" height="150" /><span className="text-lg font-medium leading-7">Council of Veterinary<br />Surgeons of Zimbabwe</span></Link><p className="mt-6 max-w-sm text-sm leading-7 text-hero-foreground/65">Safeguarding One Health and One Welfare through veterinary regulatory excellence.</p></div>
    <div><h3 className="mb-5 text-sm font-semibold">The Council</h3><div className="grid gap-3">{navigation.filter(n => n.to !== '/').slice(0, 4).map(n => <Link key={n.to} to={n.to} className="footer-link">{n.name}</Link>)}<Link to="/practices" className="footer-link">Veterinary Practices</Link></div></div>
    <div><h3 className="mb-5 text-sm font-semibold">How can we help?</h3><div className="grid justify-items-start gap-3"><a href="mailto:registrar@cvsz.co.zw" className="footer-link">registrar@cvsz.co.zw</a><a href="mailto:admin@cvsz.co.zw" className="footer-link">admin@cvsz.co.zw</a><a href="tel:+2638644109886" className="footer-link">+263 8644 109 886</a><p className="footer-link leading-6">630 Churchill Avenue, Mt Pleasant<br />Harare, Zimbabwe</p><Link to="/contact" className="footer-link">Contact the Council →</Link><Button variant="link" className="footer-link h-auto p-0" onClick={() => open('verify')}>Verify a Surgeon<ArrowRight /></Button></div></div>
    </div><div className="mt-14 flex flex-wrap items-center justify-between gap-4 border-t border-hero-foreground/15 pt-6 text-[11px] text-hero-foreground/60"><p>© 2026 Council of Veterinary Surgeons of Zimbabwe. All rights reserved.</p><span className="flex items-center gap-2"><span className="size-1.5 rounded-full bg-accent" />Ethics. Trust. Excellence.</span></div></div></footer>;
}