import React, { useState, useEffect, useMemo, useRef } from 'react';
import {
  signInAnonymously,
  onAuthStateChanged
} from 'firebase/auth';
import {
  getFirestore,
  collection,
  doc,
  setDoc,
  addDoc,
  updateDoc,
  deleteDoc,
  onSnapshot
} from 'firebase/firestore';
import {
  Calendar,
  Clock,
  CheckCircle2,
  XCircle,
  Sparkles,
  ShieldCheck,
  Award,
  MapPin,
  Phone,
  Mail,
  Instagram,
  Facebook,
  ArrowRight,
  ChevronRight,
  ChevronLeft,
  ChevronDown,
  Menu,
  X,
  Star,
  Upload,
  Filter,
  Sliders,
  Lock,
  Unlock,
  Plus,
  Trash2,
  Edit3,
  Eye,
  Share2,
  MessageCircle,
  Check,
  AlertCircle,
  Compass,
  Layers,
  UserCheck,
  FileText,
  Settings,
  LogOut,
  ExternalLink,
  Search
} from 'lucide-react';
import { auth, db, appId } from './firebase';
import {
  DEFAULT_SETTINGS,
  DEFAULT_ARTISTS,
  DEFAULT_SERVICES,
  DEFAULT_PORTFOLIO,
  DEFAULT_TESTIMONIALS,
  FAQS,
  TIME_SLOTS,
  BODY_PLACEMENTS
} from './data';

// ============================================================================
// 3. MAIN APPLICATION COMPONENT
// ============================================================================
// ---- Contact helpers: build clickable links from the admin settings ----
const phoneHref = (phone = '') => `tel:${String(phone).replace(/[^\d+]/g, '')}`;
const mailHref = (email = '') => `mailto:${String(email).trim()}`;
const whatsappHref = (number = '', text = '') =>
  `https://wa.me/${String(number).replace(/\D/g, '')}${text ? `?text=${encodeURIComponent(text)}` : ''}`;
const mapsLink = (address = '') =>
  `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`;
const mapsEmbed = (address = '') =>
  `https://maps.google.com/maps?q=${encodeURIComponent(address)}&z=15&output=embed`;
const socialUrl = (value = '', base) => {
  const v = String(value).trim();
  if (!v) return '';
  if (/^https?:\/\//i.test(v)) return v;
  return base + v.replace(/^@/, '').replace(/^\//, '');
};
// Read an image file, shrink it, and return a compact JPEG data URL (stored directly in Firestore)
const fileToResizedDataUrl = (file, maxW = 800, maxH = 1000, quality = 0.82) =>
  new Promise((resolve, reject) => {
    if (!file || !file.type.startsWith('image/')) return reject(new Error('Please choose an image file.'));
    if (file.size > 8 * 1024 * 1024) return reject(new Error('Image must be under 8MB.'));
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Could not read that file.'));
    reader.onload = (ev) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Could not read that image.'));
      img.onload = () => {
        const ratio = Math.min(maxW / img.width, maxH / img.height, 1);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(img.width * ratio));
        canvas.height = Math.max(1, Math.round(img.height * ratio));
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#171717';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        const dataUrl = canvas.toDataURL('image/jpeg', quality);
        if (dataUrl.length > 900000) return reject(new Error('Image is too large. Please use a smaller photo.'));
        resolve(dataUrl);
      };
      img.src = ev.target.result;
    };
    reader.readAsDataURL(file);
  });
const instagramUrl = (value) => socialUrl(value, 'https://instagram.com/');
const facebookUrl = (value) => socialUrl(value, 'https://facebook.com/');

export default function App() {
  // Auth & Firebase State
  const [user, setUser] = useState(null);
  const [dbReady, setDbReady] = useState(false);

  // Dynamic Firestore Collections State
  const [settings, setSettings] = useState(DEFAULT_SETTINGS);
  const [artists, setArtists] = useState(DEFAULT_ARTISTS);
  const [services, setServices] = useState(DEFAULT_SERVICES);
  const [portfolio, setPortfolio] = useState(DEFAULT_PORTFOLIO);
  const [testimonials, setTestimonials] = useState(DEFAULT_TESTIMONIALS);
  const [bookings, setBookings] = useState([]);
  const [inquiries, setInquiries] = useState([]);
  const [blockedSlots, setBlockedSlots] = useState([]);

  // Navigation & UI State
  // Page is stored in the URL hash (e.g. #admin, #artist/artist-julian) so refresh keeps the same page
  const parseHash = () => {
    const raw = window.location.hash.replace(/^#\/?/, '');
    const [page, id] = raw.split('/');
    if (!page) return { page: 'home', artistId: null };
    if (page === 'artist' && id) return { page: 'artist-detail', artistId: id };
    return { page, artistId: null };
  };
  const [currentPage, setCurrentPage] = useState(() => parseHash().page); // home, services, about, portfolio, artists, artist-detail, contact, booking, admin
  const [selectedArtistId, setSelectedArtistId] = useState(() => parseHash().artistId);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [lightboxItem, setLightboxItem] = useState(null);
  const [toast, setToast] = useState(null);
  const [cookieAccepted, setCookieAccepted] = useState(true);

  // Booking Pre-selection State
  const [bookingPreset, setBookingPreset] = useState({ serviceId: '', artistId: '' });

  // Admin Role State
  const [isAdminAuthenticated, setIsAdminAuthenticatedState] = useState(
    () => sessionStorage.getItem('aurelia_admin') === '1'
  );
  const setIsAdminAuthenticated = (value) => {
    if (value) sessionStorage.setItem('aurelia_admin', '1');
    else sessionStorage.removeItem('aurelia_admin');
    setIsAdminAuthenticatedState(value);
  };

  // Show sleek non-intrusive toast notification
  const triggerToast = (message, type = 'success') => {
    setToast({ message, type });
    setTimeout(() => setToast(null), 4200);
  };

  // Navigate helper with smooth scroll to top
  const navigateTo = (page, options = {}) => {
    if (options.artistId) setSelectedArtistId(options.artistId);
    if (options.bookingPreset) {
      setBookingPreset(options.bookingPreset);
    }
    setCurrentPage(page);
    window.location.hash =
      page === 'home' ? '' : page === 'artist-detail' ? `artist/${options.artistId || selectedArtistId}` : page;
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Keep page in sync with browser back/forward buttons
  useEffect(() => {
    const onHashChange = () => {
      const { page, artistId } = parseHash();
      setCurrentPage(page);
      if (artistId) setSelectedArtistId(artistId);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);

  // Show cookie banner on first load
  useEffect(() => {
    setCookieAccepted(false);
  }, []);

  useEffect(() => {
    document.title = settings.seoTitle || `${settings.studioName} | Luxury Custom Tattoo Studio`;
  }, [settings]);

  // Step 1: Authenticate with Firebase FIRST (Rule 3)
  useEffect(() => {
    const initAuth = async () => {
      try {
        if (false) {
          
        } else {
          await signInAnonymously(auth);
        }
      } catch (err) {
        console.error('Firebase Auth error:', err);
      }
    };
    initAuth();
    const unsub = onAuthStateChanged(auth, (currentUser) => {
      setUser(currentUser);
    });
    return () => unsub();
  }, []);

  // Step 2: Subscribe to Firestore Public Data & Seed if Empty (Rules 1, 2, 3)
  useEffect(() => {
    if (!user) return;

    const basePublic = ['artifacts', appId, 'public', 'data'];

    // Settings Listener
    const settingsRef = doc(db, ...basePublic, 'studio_settings', 'main');
    const unsubSettings = onSnapshot(
      settingsRef,
      (snap) => {
        if (snap.exists()) {
          setSettings({ ...DEFAULT_SETTINGS, ...snap.data() });
        } else {
          setDoc(settingsRef, DEFAULT_SETTINGS).catch(console.error);
        }
      },
      (err) => console.error('Settings snapshot error:', err)
    );

    // Artists Listener
    const artistsCol = collection(db, ...basePublic, 'artists');
    const unsubArtists = onSnapshot(
      artistsCol,
      (snap) => {
        if (!snap.empty) {
          setArtists(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        } else {
          DEFAULT_ARTISTS.forEach((a) => {
            setDoc(doc(db, ...basePublic, 'artists', a.id), a).catch(console.error);
          });
        }
      },
      (err) => console.error('Artists snapshot error:', err)
    );

    // Services Listener
    const servicesCol = collection(db, ...basePublic, 'services');
    const unsubServices = onSnapshot(
      servicesCol,
      (snap) => {
        if (!snap.empty) {
          setServices(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        } else {
          DEFAULT_SERVICES.forEach((s) => {
            setDoc(doc(db, ...basePublic, 'services', s.id), s).catch(console.error);
          });
        }
      },
      (err) => console.error('Services snapshot error:', err)
    );

    // Portfolio Listener
    const portfolioCol = collection(db, ...basePublic, 'portfolio');
    const unsubPortfolio = onSnapshot(
      portfolioCol,
      (snap) => {
        if (!snap.empty) {
          setPortfolio(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        } else {
          DEFAULT_PORTFOLIO.forEach((p) => {
            setDoc(doc(db, ...basePublic, 'portfolio', p.id), p).catch(console.error);
          });
        }
      },
      (err) => console.error('Portfolio snapshot error:', err)
    );

    // Testimonials Listener
    const testimonialsCol = collection(db, ...basePublic, 'testimonials');
    const unsubTestimonials = onSnapshot(
      testimonialsCol,
      (snap) => {
        if (!snap.empty) {
          setTestimonials(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        } else {
          DEFAULT_TESTIMONIALS.forEach((t) => {
            setDoc(doc(db, ...basePublic, 'testimonials', t.id), t).catch(console.error);
          });
        }
      },
      (err) => console.error('Testimonials snapshot error:', err)
    );

    // Bookings Listener (Real-time Double-Booking Prevention & Admin Management)
    const bookingsCol = collection(db, ...basePublic, 'bookings');
    const unsubBookings = onSnapshot(
      bookingsCol,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setBookings(list);
        setDbReady(true);
      },
      (err) => console.error('Bookings snapshot error:', err)
    );

    // Inquiries Listener
    const inquiriesCol = collection(db, ...basePublic, 'inquiries');
    const unsubInquiries = onSnapshot(
      inquiriesCol,
      (snap) => {
        const list = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
        list.sort((a, b) => (b.createdAt || '').localeCompare(a.createdAt || ''));
        setInquiries(list);
      },
      (err) => console.error('Inquiries snapshot error:', err)
    );

    // Blocked Slots Listener
    const blockedCol = collection(db, ...basePublic, 'blocked_slots');
    const unsubBlocked = onSnapshot(
      blockedCol,
      (snap) => {
        setBlockedSlots(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
      },
      (err) => console.error('Blocked slots snapshot error:', err)
    );

    return () => {
      unsubSettings();
      unsubArtists();
      unsubServices();
      unsubPortfolio();
      unsubTestimonials();
      unsubBookings();
      unsubInquiries();
      unsubBlocked();
    };
  }, [user]);

  // JSON-LD LocalBusiness Schema Markup
  const localBusinessSchema = useMemo(() => ({
    '@context': 'https://schema.org',
    '@type': 'TattooParlor',
    name: settings.studioName,
    description: settings.seoDescription,
    telephone: settings.phone,
    email: settings.email,
    address: {
      '@type': 'PostalAddress',
      streetAddress: settings.address
    },
    openingHours: settings.hours,
    sameAs: [instagramUrl(settings.instagram), facebookUrl(settings.facebook)].filter(Boolean),
    priceRange: '$$$'
  }), [settings]);

  return (
    <div
      className="min-h-screen bg-[#0A0A0A] text-[#F5F5F0] selection:bg-[#C6A56B] selection:text-[#0A0A0A] overflow-x-hidden"
      style={{ fontFamily: "'Manrope', sans-serif" }}
    >
      {/* Inject Schema.org JSON-LD */}
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(localBusinessSchema) }}
      />

      {/* ====================================================================
          STICKY GLASSMORPHIC NAVIGATION BAR
      ==================================================================== */}
      <header className="fixed top-0 left-0 right-0 z-50 bg-[#0A0A0A]/85 backdrop-blur-md border-b border-white/10 transition-all">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between">
          {/* Studio Brand Wordmark */}
          <button
            onClick={() => navigateTo('home')}
            className="flex items-center gap-3 text-left group focus:outline-none"
          >
            {settings.logo ? (
              <img src={settings.logo} alt={settings.studioName} className="h-12 w-auto max-w-[180px] object-contain" />
            ) : (
              <div className="w-10 h-10 border border-[#C6A56B] flex items-center justify-center bg-[#171717] group-hover:bg-[#C6A56B] transition-colors">
                <span className="font-display text-2xl text-[#C6A56B] group-hover:text-[#0A0A0A] leading-none">
                  A
                </span>
              </div>
            )}
            {(!settings.logo || settings.showBrandText !== false) && (
              <div>
                <span className="font-display text-2xl sm:text-3xl tracking-wider text-[#F5F5F0] block leading-none">
                  {settings.studioName}
                </span>
                <span className="text-[10px] uppercase tracking-[0.25em] text-[#C6A56B] block mt-0.5">
                  {settings.brandSubtitle || 'Custom Tattoo Studio'}
                </span>
              </div>
            )}
          </button>

          {/* Desktop Navigation Links */}
          <nav className="hidden lg:flex items-center gap-7 text-xs uppercase tracking-[0.18em] font-medium">
            {[
              { id: 'home', label: 'Home' },
              { id: 'services', label: 'Services' },
              { id: 'portfolio', label: 'Portfolio' },
              { id: 'artists', label: 'Artists' },
              { id: 'about', label: 'About' },
              { id: 'contact', label: 'Contact' }
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => navigateTo(item.id)}
                className={`py-2 transition-colors relative ${
                  currentPage === item.id || (item.id === 'artists' && currentPage === 'artist-detail')
                    ? 'text-[#C6A56B]'
                    : 'text-[#A3A3A3] hover:text-[#F5F5F0]'
                }`}
              >
                {item.label}
                {(currentPage === item.id || (item.id === 'artists' && currentPage === 'artist-detail')) && (
                  <span className="absolute bottom-0 left-0 right-0 h-[1.5px] bg-[#C6A56B]" />
                )}
              </button>
            ))}
          </nav>

          {/* Desktop Right CTAs */}
          <div className="hidden lg:flex items-center gap-4">
            <button
              onClick={() => navigateTo('admin')}
              className="text-xs uppercase tracking-[0.15em] text-[#A3A3A3] hover:text-[#C6A56B] flex items-center gap-1.5 px-3 py-2 border border-white/10 hover:border-[#C6A56B]/50 transition-all"
              title="Studio Admin Dashboard"
            >
              <Lock className="w-3.5 h-3.5 text-[#C6A56B]" />
              <span>Admin</span>
            </button>
            <button
              onClick={() => navigateTo('booking', { bookingPreset: { serviceId: '', artistId: '' } })}
              className="bg-[#C6A56B] hover:bg-[#d6b77e] text-[#0A0A0A] font-bold text-xs uppercase tracking-[0.18em] px-6 py-3.5 transition-all shadow-lg shadow-[#C6A56B]/10"
            >
              Book Session
            </button>
          </div>

          {/* Mobile Hamburger Trigger */}
          <button
            onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
            className="lg:hidden p-2.5 text-[#F5F5F0] hover:text-[#C6A56B] border border-white/10"
            aria-label="Toggle Menu"
          >
            {mobileMenuOpen ? <X className="w-6 h-6" /> : <Menu className="w-6 h-6" />}
          </button>
        </div>

        {/* Mobile Drawer Navigation */}
        {mobileMenuOpen && (
          <div className="lg:hidden bg-[#111111] border-b border-white/10 px-6 py-6 space-y-4">
            {[
              { id: 'home', label: 'Home' },
              { id: 'services', label: 'Services' },
              { id: 'portfolio', label: 'Portfolio / Gallery' },
              { id: 'artists', label: 'Our Artists' },
              { id: 'about', label: 'About Studio' },
              { id: 'contact', label: 'Contact' },
              { id: 'admin', label: 'Studio Admin Portal' }
            ].map((item) => (
              <button
                key={item.id}
                onClick={() => navigateTo(item.id)}
                className={`block w-full text-left py-2.5 text-sm uppercase tracking-[0.2em] border-b border-white/5 ${
                  currentPage === item.id ? 'text-[#C6A56B] font-semibold' : 'text-[#F5F5F0]'
                }`}
              >
                {item.label}
              </button>
            ))}
            <button
              onClick={() => navigateTo('booking')}
              className="w-full mt-4 bg-[#C6A56B] text-[#0A0A0A] font-bold text-xs uppercase tracking-[0.2em] py-4"
            >
              Book Your Session
            </button>
          </div>
        )}
      </header>

      {/* ====================================================================
          MAIN PAGE ROUTER VIEWPORT
      ==================================================================== */}
      <main className="pt-20">
        {currentPage === 'home' && (
          <HomePage
            settings={settings}
            services={services}
            portfolio={portfolio}
            artists={artists}
            testimonials={testimonials}
            navigateTo={navigateTo}
            setLightboxItem={setLightboxItem}
          />
        )}

        {currentPage === 'services' && (
          <ServicesPage
            services={services}
            navigateTo={navigateTo}
          />
        )}

        {currentPage === 'about' && (
          <AboutPage
            settings={settings}
            navigateTo={navigateTo}
          />
        )}

        {currentPage === 'portfolio' && (
          <PortfolioPage
            portfolio={portfolio}
            navigateTo={navigateTo}
            setLightboxItem={setLightboxItem}
          />
        )}

        {currentPage === 'artists' && (
          <ArtistsPage
            artists={artists}
            portfolio={portfolio}
            navigateTo={navigateTo}
          />
        )}

        {currentPage === 'artist-detail' && (
          <ArtistDetailPage
            artist={artists.find((a) => a.id === selectedArtistId) || artists[0]}
            portfolio={portfolio}
            testimonials={testimonials}
            navigateTo={navigateTo}
            setLightboxItem={setLightboxItem}
          />
        )}

        {currentPage === 'contact' && (
          <ContactPage
            settings={settings}
            db={db}
            appId={appId}
            triggerToast={triggerToast}
            navigateTo={navigateTo}
          />
        )}

        {currentPage === 'booking' && (
          <BookingPage
            settings={settings}
            services={services}
            artists={artists}
            bookings={bookings}
            blockedSlots={blockedSlots}
            bookingPreset={bookingPreset}
            db={db}
            appId={appId}
            triggerToast={triggerToast}
            navigateTo={navigateTo}
          />
        )}

        {currentPage === 'admin' && (
          <AdminDashboardPage
            isAdminAuthenticated={isAdminAuthenticated}
            setIsAdminAuthenticated={setIsAdminAuthenticated}
            settings={settings}
            services={services}
            artists={artists}
            portfolio={portfolio}
            bookings={bookings}
            inquiries={inquiries}
            testimonials={testimonials}
            blockedSlots={blockedSlots}
            db={db}
            appId={appId}
            triggerToast={triggerToast}
            navigateTo={navigateTo}
          />
        )}
      </main>

      {/* ====================================================================
          PORTFOLIO LIGHTBOX MODAL
      ==================================================================== */}
      {lightboxItem && (
        <div
          className="fixed inset-0 z-50 bg-black/95 backdrop-blur-md flex items-center justify-center p-4 sm:p-8"
          onClick={() => setLightboxItem(null)}
        >
          <div
            className="bg-[#171717] border border-white/15 max-w-5xl w-full grid grid-cols-1 lg:grid-cols-12 overflow-hidden shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="lg:col-span-7 bg-[#0A0A0A] flex items-center justify-center max-h-[75vh] overflow-hidden">
              <img
                src={lightboxItem.image}
                alt={lightboxItem.title}
                className="w-full h-full object-cover"
              />
            </div>
            <div className="lg:col-span-5 p-6 sm:p-8 flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between mb-4">
                  <span className="text-xs uppercase tracking-[0.2em] text-[#C6A56B] border border-[#C6A56B]/40 px-3 py-1">
                    {lightboxItem.category}
                  </span>
                  <button
                    onClick={() => setLightboxItem(null)}
                    className="text-[#A3A3A3] hover:text-white p-1.5 border border-white/10"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <h3 className="font-display text-3xl sm:text-4xl text-[#F5F5F0] mb-3">
                  {lightboxItem.title}
                </h3>

                <p className="text-sm text-[#A3A3A3] leading-relaxed mb-6">
                  {lightboxItem.description}
                </p>

                <div className="space-y-3 border-t border-b border-white/10 py-4 text-sm">
                  <div className="flex justify-between">
                    <span className="text-[#A3A3A3]">Resident Artist</span>
                    <button
                      onClick={() => {
                        const artistId = lightboxItem.artistId;
                        setLightboxItem(null);
                        if (artistId) navigateTo('artist-detail', { artistId });
                      }}
                      className="text-[#C6A56B] hover:underline font-medium"
                    >
                      {lightboxItem.artistName}
                    </button>
                  </div>
                  {lightboxItem.placement && (
                    <div className="flex justify-between">
                      <span className="text-[#A3A3A3]">Placement</span>
                      <span className="text-[#F5F5F0]">{lightboxItem.placement}</span>
                    </div>
                  )}
                  {lightboxItem.sessions && (
                    <div className="flex justify-between">
                      <span className="text-[#A3A3A3]">Session Time</span>
                      <span className="text-[#F5F5F0]">{lightboxItem.sessions}</span>
                    </div>
                  )}
                </div>
              </div>

              <div className="mt-6 space-y-3">
                <button
                  onClick={() => {
                    const artistId = lightboxItem.artistId || '';
                    setLightboxItem(null);
                    navigateTo('booking', { bookingPreset: { serviceId: '', artistId } });
                  }}
                  className="w-full bg-[#C6A56B] hover:bg-[#d6b77e] text-[#0A0A0A] font-bold text-xs uppercase tracking-[0.2em] py-4 transition-colors"
                >
                  Book Similar Custom Piece
                </button>
                <button
                  onClick={() => {
                    navigator.clipboard?.writeText(window.location.href);
                    triggerToast('Artwork link copied to clipboard for sharing.');
                  }}
                  className="w-full border border-white/15 hover:border-[#C6A56B] text-[#F5F5F0] text-xs uppercase tracking-[0.18em] py-3 flex items-center justify-center gap-2 transition-colors"
                >
                  <Share2 className="w-4 h-4 text-[#C6A56B]" />
                  <span>Share Artwork</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          FLOATING ACTION BUTTONS (WHATSAPP + STICKY BOOK NOW)
      ==================================================================== */}
      <div className="fixed bottom-10 right-6 z-40 flex flex-col sm:flex-row items-end sm:items-center gap-3">
        <a
          href={whatsappHref(
            settings.whatsapp,
            `Hello ${settings.studioName}, I would like to inquire about a custom tattoo session.`
          )}
          target="_blank"
          rel="noopener noreferrer"
          className="bg-[#171717] hover:bg-[#202020] text-[#F5F5F0] border border-white/15 hover:border-[#C6A56B] p-3.5 rounded-full shadow-2xl flex items-center gap-2 transition-all group"
          title="Quick WhatsApp Inquiry"
        >
          <MessageCircle className="w-5 h-5 text-[#25D366]" />
          <span className="hidden md:inline text-xs uppercase tracking-wider pr-1">WhatsApp</span>
        </a>

        {currentPage !== 'booking' && (
          <button
            onClick={() => navigateTo('booking')}
            className="bg-[#C6A56B] hover:bg-[#d6b77e] text-[#0A0A0A] font-bold text-xs uppercase tracking-[0.2em] px-6 py-4 shadow-2xl shadow-black/80 flex items-center gap-2 transition-transform hover:-translate-y-0.5"
          >
            <Calendar className="w-4 h-4" />
            <span>Book Now</span>
          </button>
        )}
      </div>

      {/* ====================================================================
          COOKIE CONSENT BANNER
      ==================================================================== */}
      {!cookieAccepted && (
        <div className="fixed bottom-0 left-0 right-0 z-40 bg-[#141414] border-t border-white/10 px-4 py-3.5">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#A3A3A3]">
            <p>
              We use essential session storage and analytics to elevate your consultation & booking experience.
            </p>
            <div className="flex items-center gap-3 shrink-0">
              <button
                onClick={() => setCookieAccepted(true)}
                className="bg-[#C6A56B] text-[#0A0A0A] font-semibold uppercase tracking-wider px-4 py-2"
              >
                Accept
              </button>
              <button
                onClick={() => setCookieAccepted(true)}
                className="border border-white/15 text-[#F5F5F0] uppercase tracking-wider px-4 py-2"
              >
                Decline
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ====================================================================
          TOAST FEEDBACK NOTIFICATION
      ==================================================================== */}
      {toast && (
        <div className="fixed top-24 right-6 z-50 bg-[#171717] border border-[#C6A56B] text-[#F5F5F0] px-5 py-4 shadow-2xl flex items-center gap-3 max-w-md animate-fade-in">
          {toast.type === 'error' ? (
            <AlertCircle className="w-5 h-5 text-red-400 shrink-0" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-[#C6A56B] shrink-0" />
          )}
          <span className="text-sm">{toast.message}</span>
        </div>
      )}

      {/* ====================================================================
          LUXURY EDITORIAL FOOTER
      ==================================================================== */}
      <footer className="bg-[#070707] border-t border-white/10 pt-20 pb-12 mt-24">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-12 pb-16 border-b border-white/10">
            {/* Brand Column */}
            <div className="space-y-5">
              <div className="flex items-center gap-3">
                {settings.logo ? (
                  <img src={settings.logo} alt={settings.studioName} className="h-11 w-auto max-w-[180px] object-contain" />
                ) : (
                  <div className="w-9 h-9 border border-[#C6A56B] flex items-center justify-center bg-[#171717]">
                    <span className="font-display text-xl text-[#C6A56B]">A</span>
                  </div>
                )}
                {(!settings.logo || settings.showBrandText !== false) && (
                  <span className="font-display text-2xl tracking-wider text-[#F5F5F0]">
                    {settings.studioName}
                  </span>
                )}
              </div>
              <p className="text-sm text-[#A3A3A3] leading-relaxed">
                An architectural sanctuary dedicated to bespoke tattooing, fine art craftsmanship, and uncompromising medical-grade hygiene.
              </p>
              <div className="flex items-center gap-4 pt-2">
                {settings.instagram && (
                  <a
                    href={instagramUrl(settings.instagram)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-10 h-10 border border-white/15 flex items-center justify-center text-[#F5F5F0] hover:border-[#C6A56B] hover:text-[#C6A56B] transition-colors"
                    aria-label="Instagram"
                  >
                    <Instagram className="w-4 h-4" />
                  </a>
                )}
                {settings.facebook && (
                  <a
                    href={facebookUrl(settings.facebook)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="w-10 h-10 border border-white/15 flex items-center justify-center text-[#F5F5F0] hover:border-[#C6A56B] hover:text-[#C6A56B] transition-colors"
                    aria-label="Facebook"
                  >
                    <Facebook className="w-4 h-4" />
                  </a>
                )}
              </div>
            </div>

            {/* Navigation */}
            <div>
              <h4 className="font-display text-xl tracking-wider text-[#F5F5F0] mb-5">Studio</h4>
              <ul className="space-y-3 text-sm text-[#A3A3A3]">
                <li><button onClick={() => navigateTo('home')} className="hover:text-[#C6A56B]">Home</button></li>
                <li><button onClick={() => navigateTo('services')} className="hover:text-[#C6A56B]">Tattoo Services</button></li>
                <li><button onClick={() => navigateTo('portfolio')} className="hover:text-[#C6A56B]">Curated Portfolio</button></li>
                <li><button onClick={() => navigateTo('artists')} className="hover:text-[#C6A56B]">Resident Artists</button></li>
                <li><button onClick={() => navigateTo('about')} className="hover:text-[#C6A56B]">Philosophy & Hygiene</button></li>
                <li><button onClick={() => navigateTo('contact')} className="hover:text-[#C6A56B]">Contact & Location</button></li>
              </ul>
            </div>

            {/* Specialties */}
            <div>
              <h4 className="font-display text-xl tracking-wider text-[#F5F5F0] mb-5">Disciplines</h4>
              <ul className="space-y-3 text-sm text-[#A3A3A3]">
                {services.slice(0, 6).map((srv) => (
                  <li key={srv.id}>
                    <button
                      onClick={() => navigateTo('booking', { bookingPreset: { serviceId: srv.id, artistId: '' } })}
                      className="hover:text-[#C6A56B] text-left"
                    >
                      {srv.title}
                    </button>
                  </li>
                ))}
              </ul>
            </div>

            {/* Contact & Hours */}
            <div className="space-y-4 text-sm text-[#A3A3A3]">
              <h4 className="font-display text-xl tracking-wider text-[#F5F5F0] mb-5">Visit The Studio</h4>
              {settings.address && (
                <p className="flex items-start gap-3">
                  <MapPin className="w-4 h-4 text-[#C6A56B] shrink-0 mt-1" />
                  <a href={mapsLink(settings.address)} target="_blank" rel="noopener noreferrer" className="hover:text-[#C6A56B] transition-colors">
                    {settings.address}
                  </a>
                </p>
              )}
              {settings.phone && (
                <p className="flex items-center gap-3">
                  <Phone className="w-4 h-4 text-[#C6A56B] shrink-0" />
                  <a href={phoneHref(settings.phone)} className="hover:text-[#C6A56B] transition-colors">
                    {settings.phone}
                  </a>
                </p>
              )}
              {settings.email && (
                <p className="flex items-center gap-3">
                  <Mail className="w-4 h-4 text-[#C6A56B] shrink-0" />
                  <a href={mailHref(settings.email)} className="hover:text-[#C6A56B] transition-colors break-all">
                    {settings.email}
                  </a>
                </p>
              )}
              {settings.hours && (
                <p className="flex items-start gap-3">
                  <Clock className="w-4 h-4 text-[#C6A56B] shrink-0 mt-1" />
                  <span>{settings.hours}</span>
                </p>
              )}
            </div>
          </div>

          <div className="pt-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#A3A3A3]">
            <p>© {new Date().getFullYear()} {settings.studioName}. All Rights Reserved. 18+ Valid Government ID Required.</p>
            <div className="flex items-center gap-6">
              <button
                onClick={() => navigateTo('admin')}
                className="text-[#A3A3A3] hover:text-[#C6A56B] flex items-center gap-1.5"
              >
                <Lock className="w-3.5 h-3.5" />
                <span>Studio Admin Dashboard</span>
              </button>
            </div>
          </div>
        </div>
      </footer>
    </div>
  );
}

// ============================================================================
// 4. PAGE 1: HOMEPAGE
// ============================================================================
function HomePage({ settings, services, portfolio, artists, testimonials, navigateTo, setLightboxItem }) {
  const [portfolioFilter, setPortfolioFilter] = useState('All');
  const [compareSlider, setCompareSlider] = useState(50);

  const featuredServices = services.filter((s) => s.featured).slice(0, 6);
  const categories = ['All', 'Realism', 'Fine Line', 'Japanese', 'Geometric', 'Black & Grey', 'Cover-Ups'];

  const filteredPortfolio = useMemo(() => {
    if (portfolioFilter === 'All') return portfolio.slice(0, 6);
    return portfolio.filter((p) => p.category === portfolioFilter).slice(0, 6);
  }, [portfolio, portfolioFilter]);

  return (
    <div>
      {/* 1. FULL-SCREEN IMMERSIVE HERO SECTION */}
      <section className="relative min-h-[92vh] flex items-center border-b border-white/10 overflow-hidden">
        {/* Background High-Contrast Dark Photography */}
        <div className="absolute inset-0 z-0">
          <img
            src="https://images.unsplash.com/photo-1598371839696-5c5bb00bdc28?auto=format&fit=crop&w=2000&q=85"
            alt="Master tattoo artist working in dark luxury studio"
            className="w-full h-full object-cover object-center scale-105 filter brightness-[0.38] contrast-125"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#0A0A0A] via-[#0A0A0A]/80 to-transparent" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A] via-transparent to-[#0A0A0A]/40" />
        </div>

        <div className="relative z-10 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-20 w-full">
          <div className="max-w-3xl space-y-7">
            {/* Location & Trust Pill */}
            <div className="inline-flex items-center gap-2.5 px-4 py-2 bg-[#171717]/90 border border-[#C6A56B]/40 text-xs uppercase tracking-[0.22em] text-[#C6A56B]">
              <MapPin className="w-3.5 h-3.5" />
              <span>{settings.shortLocation || 'By Appointment'} • Private Appointment Studio</span>
            </div>

            {/* Bold Display Headline */}
            <h1 className="font-display text-6xl sm:text-7xl md:text-8xl lg:text-9xl text-[#F5F5F0] leading-[0.92] tracking-wide">
              {settings.tagline}
            </h1>

            {/* Supporting Copy */}
            <p className="text-lg sm:text-xl text-[#A3A3A3] max-w-xl leading-relaxed font-light">
              {settings.subTagline}
            </p>

            {/* Primary & Secondary CTAs */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-4 pt-2">
              <button
                onClick={() => navigateTo('booking')}
                className="bg-[#C6A56B] hover:bg-[#d6b77e] text-[#0A0A0A] font-bold text-xs uppercase tracking-[0.22em] px-9 py-5 flex items-center justify-center gap-3 transition-all shadow-xl shadow-[#C6A56B]/15"
              >
                <span>Book Your Session</span>
                <ArrowRight className="w-4 h-4" />
              </button>
              <button
                onClick={() => navigateTo('portfolio')}
                className="bg-[#171717]/80 hover:bg-[#202020] text-[#F5F5F0] border border-white/20 hover:border-[#C6A56B] font-semibold text-xs uppercase tracking-[0.22em] px-9 py-5 flex items-center justify-center gap-3 transition-all"
              >
                <span>Explore Our Work</span>
              </button>
            </div>

            {/* Trust Bar */}
            <div className="pt-8 border-t border-white/10 flex flex-wrap items-center gap-6 text-xs text-[#A3A3A3] tracking-wider uppercase">
              <span className="flex items-center gap-2">
                <ShieldCheck className="w-4 h-4 text-[#C6A56B]" />
                {settings.trustStatement}
              </span>
            </div>
          </div>
        </div>
      </section>

      {/* 2. FEATURED SERVICES (6 LUXURY CARDS) */}
      <section className="py-24 bg-[#0A0A0A] border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-14 gap-6">
            <div>
              <span className="text-xs uppercase tracking-[0.25em] text-[#C6A56B] block mb-3">
                Bespoke Disciplines
              </span>
              <h2 className="font-display text-5xl sm:text-6xl text-[#F5F5F0]">
                SIGNATURE TATTOO SERVICES
              </h2>
            </div>
            <button
              onClick={() => navigateTo('services')}
              className="text-xs uppercase tracking-[0.2em] text-[#C6A56B] hover:text-[#F5F5F0] flex items-center gap-2 self-start md:self-auto"
            >
              <span>View All 10 Specialties</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
            {featuredServices.map((srv) => (
              <div
                key={srv.id}
                className="group bg-[#171717] border border-white/10 hover:border-[#C6A56B]/60 transition-all duration-500 flex flex-col justify-between overflow-hidden"
              >
                <div>
                  <div className="relative h-64 overflow-hidden bg-[#0A0A0A]">
                    <img
                      src={srv.image}
                      alt={srv.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 filter brightness-90"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#171717] via-transparent to-transparent" />
                    <span className="absolute top-4 left-4 bg-[#0A0A0A]/85 backdrop-blur-sm border border-white/10 px-3 py-1 text-[11px] uppercase tracking-widest text-[#C6A56B]">
                      {srv.priceGuide}
                    </span>
                  </div>
                  <div className="p-7">
                    <h3 className="font-display text-3xl text-[#F5F5F0] mb-3 group-hover:text-[#C6A56B] transition-colors">
                      {srv.title}
                    </h3>
                    <p className="text-sm text-[#A3A3A3] leading-relaxed mb-5">
                      {srv.description}
                    </p>
                  </div>
                </div>
                <div className="px-7 pb-7 pt-2 flex items-center justify-between border-t border-white/5">
                  <span className="text-xs text-[#A3A3A3]">{srv.duration}</span>
                  <button
                    onClick={() => navigateTo('booking', { bookingPreset: { serviceId: srv.id, artistId: '' } })}
                    className="text-xs uppercase tracking-[0.18em] text-[#C6A56B] font-semibold flex items-center gap-1.5 group-hover:translate-x-1 transition-transform"
                  >
                    <span>Book Service</span>
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 3. FEATURED PORTFOLIO (ASYMMETRICAL EDITORIAL GRID + FILTERS) */}
      <section className="py-24 bg-[#111111] border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between mb-12 gap-6">
            <div>
              <span className="text-xs uppercase tracking-[0.25em] text-[#C6A56B] block mb-3">
                Permanent Gallery
              </span>
              <h2 className="font-display text-5xl sm:text-6xl text-[#F5F5F0]">
                CURATED MASTERWORKS
              </h2>
            </div>

            {/* Category Filter Bar */}
            <div className="flex flex-wrap gap-2">
              {categories.map((cat) => (
                <button
                  key={cat}
                  onClick={() => setPortfolioFilter(cat)}
                  className={`px-4 py-2 text-xs uppercase tracking-[0.16em] transition-all border ${
                    portfolioFilter === cat
                      ? 'bg-[#C6A56B] text-[#0A0A0A] border-[#C6A56B] font-bold'
                      : 'bg-[#171717] text-[#A3A3A3] border-white/10 hover:border-[#C6A56B]/50 hover:text-[#F5F5F0]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>

          {/* Asymmetrical Editorial Grid */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-6">
            {filteredPortfolio.map((item, idx) => {
              const colSpan =
                idx === 0 || idx === 3
                  ? 'md:col-span-7'
                  : 'md:col-span-5';
              return (
                <div
                  key={item.id}
                  onClick={() => setLightboxItem(item)}
                  className={`${colSpan} group relative h-80 sm:h-96 overflow-hidden bg-[#171717] border border-white/10 cursor-pointer`}
                >
                  <img
                    src={item.image}
                    alt={item.title}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700 filter brightness-90"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-[#0A0A0A] via-[#0A0A0A]/25 to-transparent opacity-85 group-hover:opacity-95 transition-opacity" />
                  <div className="absolute bottom-0 left-0 right-0 p-6 sm:p-8 flex items-end justify-between">
                    <div>
                      <span className="text-[11px] uppercase tracking-[0.2em] text-[#C6A56B] block mb-1">
                        {item.category} • By {item.artistName}
                      </span>
                      <h3 className="font-display text-2xl sm:text-3xl text-[#F5F5F0]">
                        {item.title}
                      </h3>
                    </div>
                    <div className="w-10 h-10 border border-white/20 group-hover:border-[#C6A56B] group-hover:bg-[#C6A56B] group-hover:text-[#0A0A0A] flex items-center justify-center transition-all">
                      <Eye className="w-4 h-4" />
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="mt-12 text-center">
            <button
              onClick={() => navigateTo('portfolio')}
              className="border border-[#C6A56B] text-[#C6A56B] hover:bg-[#C6A56B] hover:text-[#0A0A0A] font-bold text-xs uppercase tracking-[0.22em] px-10 py-4 transition-all"
            >
              View Full Portfolio
            </button>
          </div>
        </div>
      </section>

      {/* 4. MEET OUR ARTISTS */}
      <section className="py-24 bg-[#0A0A0A] border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-14 gap-6">
            <div>
              <span className="text-xs uppercase tracking-[0.25em] text-[#C6A56B] block mb-3">
                The Collective
              </span>
              <h2 className="font-display text-5xl sm:text-6xl text-[#F5F5F0]">
                MEET OUR RESIDENT ARTISTS
              </h2>
            </div>
            <button
              onClick={() => navigateTo('artists')}
              className="text-xs uppercase tracking-[0.2em] text-[#C6A56B] hover:text-[#F5F5F0] flex items-center gap-2"
            >
              <span>Meet The Artists</span>
              <ArrowRight className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
            {artists.map((artist) => (
              <div
                key={artist.id}
                className="group bg-[#171717] border border-white/10 hover:border-[#C6A56B]/60 transition-all flex flex-col justify-between"
              >
                <div>
                  <div className="relative h-80 overflow-hidden bg-[#0A0A0A]">
                    <img
                      src={artist.portrait}
                      alt={artist.name}
                      className="w-full h-full object-cover grayscale group-hover:grayscale-0 group-hover:scale-105 transition-all duration-700"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-[#171717] via-transparent to-transparent" />
                    <span className="absolute bottom-3 left-4 text-xs uppercase tracking-widest text-[#C6A56B] bg-[#0A0A0A]/80 px-2.5 py-1 border border-white/10">
                      {artist.experience} Exp.
                    </span>
                  </div>
                  <div className="p-6">
                    <h3 className="font-display text-3xl text-[#F5F5F0] mb-1">
                      {artist.name}
                    </h3>
                    <p className="text-xs uppercase tracking-[0.15em] text-[#C6A56B] mb-3">
                      {artist.specialties?.[0]}
                    </p>
                    <p className="text-sm text-[#A3A3A3] line-clamp-3 leading-relaxed">
                      {artist.bio}
                    </p>
                  </div>
                </div>

                <div className="p-6 pt-0 flex items-center gap-3">
                  <button
                    onClick={() => navigateTo('artist-detail', { artistId: artist.id })}
                    className="flex-1 border border-white/15 hover:border-[#C6A56B] text-[#F5F5F0] text-xs uppercase tracking-wider py-3 transition-colors"
                  >
                    Portfolio
                  </button>
                  <button
                    onClick={() => navigateTo('booking', { bookingPreset: { serviceId: '', artistId: artist.id } })}
                    className="flex-1 bg-[#C6A56B] hover:bg-[#d6b77e] text-[#0A0A0A] font-bold text-xs uppercase tracking-wider py-3 transition-colors"
                  >
                    Book
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 5. WHY CHOOSE US (6 PILLARS) & OUR PROCESS (4 STEPS) */}
      <section className="py-24 bg-[#141414] border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Why Choose Us */}
          <div className="text-center max-w-2xl mx-auto mb-16">
            <span className="text-xs uppercase tracking-[0.25em] text-[#C6A56B] block mb-3">
              The {settings.studioName} Standard
            </span>
            <h2 className="font-display text-5xl sm:text-6xl text-[#F5F5F0]">
              WHY DISCERNING CLIENTS CHOOSE US
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-28">
            {[
              {
                icon: Award,
                title: 'Experienced Tattoo Artists',
                desc: 'Internationally recognized resident specialists with 8–14+ years of fine-art and skin mastery.'
              },
              {
                icon: Sparkles,
                title: '100% Custom Artwork',
                desc: 'Every composition is drawn from scratch to honor your personal story and body flow. Never mass-copied.'
              },
              {
                icon: ShieldCheck,
                title: 'Premium Hygiene Standards',
                desc: 'Hospital-grade autoclave sterilization, single-use sealed needle cartridges, and medical barrier protocols.'
              },
              {
                icon: Sliders,
                title: 'Professional Equipment',
                desc: 'Precision rotary machines and vegan, EU-REACH certified archival pigments for crisp healed longevity.'
              },
              {
                icon: UserCheck,
                title: 'Personalized Consultations',
                desc: 'Dedicated 1-on-1 design sessions with digital stencil mockups mapped directly onto your anatomy.'
              },
              {
                icon: Compass,
                title: 'Comfortable Studio Experience',
                desc: 'Architectural private suites, curated ambient acoustics, ergonomic tables, and attentive concierge hospitality.'
              }
            ].map((item, i) => {
              const Icon = item.icon;
              return (
                <div
                  key={i}
                  className="bg-[#171717] border border-white/10 p-8 hover:border-[#C6A56B]/50 transition-colors"
                >
                  <div className="w-12 h-12 bg-[#0A0A0A] border border-[#C6A56B]/40 flex items-center justify-center mb-6">
                    <Icon className="w-5 h-5 text-[#C6A56B]" />
                  </div>
                  <h3 className="font-display text-2xl text-[#F5F5F0] mb-2">{item.title}</h3>
                  <p className="text-sm text-[#A3A3A3] leading-relaxed">{item.desc}</p>
                </div>
              );
            })}
          </div>

          {/* Our 4-Step Process */}
          <div className="border-t border-white/10 pt-20">
            <div className="mb-14">
              <span className="text-xs uppercase tracking-[0.25em] text-[#C6A56B] block mb-3">
                Seamless Journey
              </span>
              <h2 className="font-display text-5xl sm:text-6xl text-[#F5F5F0]">
                OUR 4-STEP TATTOO PROCESS
              </h2>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
              {[
                {
                  step: '01',
                  title: 'Submit Your Tattoo Idea',
                  desc: 'Share your concept, preferred placement, size, and visual references through our online booking portal.'
                },
                {
                  step: '02',
                  title: 'Consultation & Design',
                  desc: 'Collaborate directly with your chosen artist to refine scale, composition, and custom stencil details.'
                },
                {
                  step: '03',
                  title: 'Book Your Session',
                  desc: 'Lock in your verified studio date and time slot with instant calendar confirmation.'
                },
                {
                  step: '04',
                  title: 'Get Your Custom Tattoo',
                  desc: `Arrive at our ${settings.shortLocation || 'private'} studio and experience a calm, sterile, unforgettable tattooing session.`
                }
              ].map((p) => (
                <div key={p.step} className="relative bg-[#171717] border border-white/10 p-8">
                  <span className="font-display text-6xl text-[#C6A56B]/25 block mb-4">
                    {p.step}
                  </span>
                  <h3 className="font-display text-2xl text-[#F5F5F0] mb-3">{p.title}</h3>
                  <p className="text-sm text-[#A3A3A3] leading-relaxed">{p.desc}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 6. BEFORE & AFTER COVER-UP TRANSFORMATION + CLIENT TESTIMONIALS */}
      <section className="py-24 bg-[#0A0A0A] border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          {/* Interactive Cover-Up Transformation Showcase */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center mb-28">
            <div className="lg:col-span-5 space-y-5">
              <span className="text-xs uppercase tracking-[0.25em] text-[#C6A56B] block">
                Cover-Up & Rework Mastery
              </span>
              <h2 className="font-display text-5xl text-[#F5F5F0]">
                RECLAIMING YOUR CANVAS
              </h2>
              <p className="text-sm text-[#A3A3A3] leading-relaxed">
                Slide to inspect how our resident specialists transform faded, dated tattoos into bold, museum-worthy custom pieces without requiring painful laser sessions.
              </p>
              <div className="pt-2">
                <button
                  onClick={() => navigateTo('booking', { bookingPreset: { serviceId: 'srv-coverup', artistId: '' } })}
                  className="border border-[#C6A56B] text-[#C6A56B] hover:bg-[#C6A56B] hover:text-[#0A0A0A] text-xs font-bold uppercase tracking-[0.2em] px-6 py-3.5 transition-colors"
                >
                  Request Cover-Up Evaluation
                </button>
              </div>
            </div>

            <div className="lg:col-span-7">
              <div className="relative h-80 sm:h-96 border border-white/15 overflow-hidden select-none bg-[#171717]">
                {/* After Image (Full Background) */}
                <img
                  src="https://images.unsplash.com/photo-1590246814883-57c511e76523?auto=format&fit=crop&w=1200&q=80"
                  alt="After custom Japanese dragon cover-up tattoo"
                  className="w-full h-full object-cover"
                />
                <span className="absolute top-4 right-4 bg-[#0A0A0A]/85 border border-[#C6A56B] text-[#C6A56B] text-[11px] uppercase tracking-widest px-3 py-1">
                  After • Custom Rework
                </span>

                {/* Before Image (Clipped by Slider) */}
                <div
                  className="absolute inset-0 overflow-hidden"
                  style={{ width: `${compareSlider}%` }}
                >
                  <img
                    src="https://images.unsplash.com/photo-1542727365-19732a80dcfd?auto=format&fit=crop&w=1200&q=80"
                    alt="Before faded tattoo"
                    className="w-full h-full object-cover filter grayscale contrast-75 brightness-75"
                  />
                  <span className="absolute top-4 left-4 bg-[#0A0A0A]/85 border border-white/20 text-[#F5F5F0] text-[11px] uppercase tracking-widest px-3 py-1">
                    Before • Faded Ink
                  </span>
                </div>

                {/* Vertical Divider Handle */}
                <div
                  className="absolute top-0 bottom-0 w-0.5 bg-[#C6A56B] pointer-events-none"
                  style={{ left: `${compareSlider}%` }}
                >
                  <div className="w-9 h-9 rounded-full bg-[#C6A56B] text-[#0A0A0A] flex items-center justify-center shadow-xl -translate-x-1/2 absolute top-1/2 -translate-y-1/2 font-bold text-xs">
                    ↔
                  </div>
                </div>

                <input
                  type="range"
                  min="5"
                  max="95"
                  value={compareSlider}
                  onChange={(e) => setCompareSlider(Number(e.target.value))}
                  aria-label="Before and After Comparison Slider"
                  className="absolute inset-0 w-full h-full opacity-0 cursor-ew-resize"
                />
              </div>
            </div>
          </div>

          {/* Verified Client Testimonials */}
          <div>
            <div className="text-center max-w-2xl mx-auto mb-14">
              <span className="text-xs uppercase tracking-[0.25em] text-[#C6A56B] block mb-3">
                Client Stories
              </span>
              <h2 className="font-display text-5xl sm:text-6xl text-[#F5F5F0]">
                TRUSTED BY COLLECTORS
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
              {testimonials.map((t) => (
                <div
                  key={t.id}
                  className="bg-[#171717] border border-white/10 p-8 flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-center gap-1 text-[#C6A56B] mb-5">
                      {Array.from({ length: t.rating || 5 }).map((_, i) => (
                        <Star key={i} className="w-4 h-4 fill-[#C6A56B]" />
                      ))}
                    </div>
                    <p className="text-sm text-[#F5F5F0]/90 italic leading-relaxed mb-6">
                      "{t.quote}"
                    </p>
                  </div>
                  <div className="flex items-center gap-3.5 pt-4 border-t border-white/10">
                    <img
                      src={t.avatar || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80'}
                      alt={t.clientName}
                      className="w-11 h-11 rounded-full object-cover border border-[#C6A56B]/50"
                    />
                    <div>
                      <h4 className="text-sm font-semibold text-[#F5F5F0]">{t.clientName}</h4>
                      <p className="text-xs text-[#A3A3A3]">
                        {t.service} • {t.artistName}
                      </p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* 7. INSTAGRAM FEED PREVIEW STRIP */}
      <section className="py-16 bg-[#111111] border-b border-white/10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between mb-8">
            <div className="flex items-center gap-3">
              <Instagram className="w-5 h-5 text-[#C6A56B]" />
              <span className="text-xs uppercase tracking-[0.2em] text-[#F5F5F0]">
                Follow The Daily Studio Journal • {settings.instagram}
              </span>
            </div>
            <a
              href={instagramUrl(settings.instagram)}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs uppercase tracking-widest text-[#C6A56B] hover:underline"
            >
              Open Instagram
            </a>
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {portfolio.slice(0, 6).map((item) => (
              <div
                key={`ig-${item.id}`}
                onClick={() => setLightboxItem(item)}
                className="relative aspect-square overflow-hidden bg-[#171717] group cursor-pointer"
              >
                <img
                  src={item.image}
                  alt={item.title}
                  className="w-full h-full object-cover group-hover:scale-110 transition-transform duration-500"
                />
                <div className="absolute inset-0 bg-black/50 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                  <Instagram className="w-6 h-6 text-[#C6A56B]" />
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* 8. FINAL CONVERSION CTA BANNER */}
      <section className="py-28 bg-[#0A0A0A] relative overflow-hidden">
        <div className="max-w-4xl mx-auto px-4 sm:px-6 text-center relative z-10 space-y-6">
          <span className="text-xs uppercase tracking-[0.3em] text-[#C6A56B] block">
            Begin Your Commission
          </span>
          <h2 className="font-display text-6xl sm:text-7xl md:text-8xl text-[#F5F5F0] leading-none">
            YOUR NEXT MASTERPIECE STARTS HERE.
          </h2>
          <p className="text-lg text-[#A3A3A3] max-w-xl mx-auto">
            Let's turn your vision into something permanent. Reserve a private consultation or full tattoo session online in under two minutes.
          </p>
          <div className="pt-4">
            <button
              onClick={() => navigateTo('booking')}
              className="bg-[#C6A56B] hover:bg-[#d6b77e] text-[#0A0A0A] font-bold text-xs uppercase tracking-[0.25em] px-12 py-5 shadow-2xl shadow-[#C6A56B]/20 transition-all"
            >
              Book Your Appointment
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}

// ============================================================================
// 5. PAGE 2: SERVICES PAGE
// ============================================================================
function ServicesPage({ services, navigateTo }) {
  const [openFaq, setOpenFaq] = useState(0);

  return (
    <div className="py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Page Header */}
        <div className="max-w-3xl mb-16">
          <span className="text-xs uppercase tracking-[0.25em] text-[#C6A56B] block mb-3">
            Full Capabilities
          </span>
          <h1 className="font-display text-6xl sm:text-7xl text-[#F5F5F0] mb-5">
            BESPOKE TATTOO SERVICES
          </h1>
          <p className="text-base sm:text-lg text-[#A3A3A3] leading-relaxed">
            From single-needle botanical micro-studies to multi-session Japanese bodysuits and photorealistic sleeves, every service includes custom design preparation, sterile single-use medical equipment, and comprehensive aftercare guidance.
          </p>
        </div>

        {/* All 10 Services Catalog */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-8 mb-24">
          {services.map((srv) => (
            <div
              key={srv.id}
              className="bg-[#171717] border border-white/10 hover:border-[#C6A56B]/60 transition-all grid grid-cols-1 sm:grid-cols-12 overflow-hidden"
            >
              <div className="sm:col-span-5 relative min-h-[240px] bg-[#0A0A0A]">
                <img
                  src={srv.image}
                  alt={srv.title}
                  className="w-full h-full object-cover"
                />
              </div>
              <div className="sm:col-span-7 p-6 sm:p-7 flex flex-col justify-between">
                <div>
                  <div className="flex items-center justify-between gap-2 mb-2">
                    <span className="text-[11px] uppercase tracking-widest text-[#C6A56B]">
                      {srv.priceGuide}
                    </span>
                    <span className="text-[11px] text-[#A3A3A3]">{srv.duration}</span>
                  </div>
                  <h2 className="font-display text-3xl text-[#F5F5F0] mb-3">{srv.title}</h2>
                  <p className="text-sm text-[#A3A3A3] leading-relaxed mb-4">
                    {srv.description}
                  </p>
                  <div className="space-y-2 text-xs mb-6">
                    <div>
                      <span className="text-[#F5F5F0] font-semibold">Ideal Styles: </span>
                      <span className="text-[#A3A3A3]">{(srv.idealStyles || []).join(', ')}</span>
                    </div>
                    <div>
                      <span className="text-[#F5F5F0] font-semibold">Recommended Placements: </span>
                      <span className="text-[#A3A3A3]">{srv.placements}</span>
                    </div>
                  </div>
                </div>
                <button
                  onClick={() => navigateTo('booking', { bookingPreset: { serviceId: srv.id, artistId: '' } })}
                  className="w-full bg-[#C6A56B] hover:bg-[#d6b77e] text-[#0A0A0A] font-bold text-xs uppercase tracking-[0.2em] py-3.5 transition-colors"
                >
                  Book This Service
                </button>
              </div>
            </div>
          ))}
        </div>

        {/* Consultation Guide Section */}
        <div className="bg-[#171717] border border-[#C6A56B]/40 p-8 sm:p-12 mb-24 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-4">
            <span className="text-xs uppercase tracking-[0.25em] text-[#C6A56B]">
              Complimentary Pre-Session Review
            </span>
            <h2 className="font-display text-4xl sm:text-5xl text-[#F5F5F0]">
              UNSURE ABOUT SIZE, PLACEMENT, OR STYLE?
            </h2>
            <p className="text-sm sm:text-base text-[#A3A3A3] leading-relaxed">
              Every major commission starts with a personalized artist consultation. We evaluate your skin tone, muscle contour, and reference imagery to engineer a design that flows naturally and retains crisp contrast decades from now.
            </p>
          </div>
          <div className="lg:col-span-4 flex lg:justify-end">
            <button
              onClick={() => navigateTo('booking')}
              className="w-full sm:w-auto bg-[#C6A56B] hover:bg-[#d6b77e] text-[#0A0A0A] font-bold text-xs uppercase tracking-[0.2em] px-8 py-4"
            >
              Start Concept Submission
            </button>
          </div>
        </div>

        {/* Interactive FAQ Accordion */}
        <div className="max-w-3xl mx-auto">
          <h2 className="font-display text-4xl sm:text-5xl text-[#F5F5F0] text-center mb-10">
            FREQUENTLY ASKED QUESTIONS
          </h2>
          <div className="space-y-4">
            {FAQS.map((faq, idx) => (
              <div key={idx} className="bg-[#171717] border border-white/10">
                <button
                  onClick={() => setOpenFaq(openFaq === idx ? -1 : idx)}
                  className="w-full px-6 py-5 text-left flex items-center justify-between gap-4"
                >
                  <span className="font-semibold text-sm sm:text-base text-[#F5F5F0]">{faq.q}</span>
                  <ChevronDown
                    className={`w-5 h-5 text-[#C6A56B] shrink-0 transition-transform ${
                      openFaq === idx ? 'rotate-180' : ''
                    }`}
                  />
                </button>
                {openFaq === idx && (
                  <div className="px-6 pb-5 text-sm text-[#A3A3A3] leading-relaxed border-t border-white/5 pt-4">
                    {faq.a}
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 6. PAGE 3: ABOUT US PAGE
// ============================================================================
function AboutPage({ settings, navigateTo }) {
  return (
    <div className="py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Hero Editorial Header */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center mb-24">
          <div className="lg:col-span-6 space-y-6">
            <span className="text-xs uppercase tracking-[0.25em] text-[#C6A56B] block">
              Our Heritage & Ethos
            </span>
            <h1 className="font-display text-6xl sm:text-7xl text-[#F5F5F0] leading-[0.95]">
              MORE THAN INK. IT'S YOUR STORY.
            </h1>
            <p className="text-base text-[#A3A3A3] leading-relaxed">
              Founded in {settings.shortLocation || 'our home city'} by fine artist and realism director Julian Vance, {settings.studioName} was conceived to bridge the gap between contemporary art galleries and luxury private tattoo ateliers.
            </p>
            <p className="text-base text-[#A3A3A3] leading-relaxed">
              We rejected the loud, rushed walk-in parlor model in favor of calm architectural spaces, unhurried artistic collaboration, and museum-level technical rigor.
            </p>
          </div>
          <div className="lg:col-span-6">
            <div className="relative h-[460px] border border-white/15 overflow-hidden">
              <img
                src="https://images.unsplash.com/photo-1598371839696-5c5bb00bdc28?auto=format&fit=crop&w=1200&q=85"
                alt={`${settings.studioName} Private Workspace`}
                className="w-full h-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Mission, Vision & Philosophy */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mb-24">
          <div className="bg-[#171717] border border-white/10 p-8">
            <span className="text-xs uppercase tracking-[0.2em] text-[#C6A56B] block mb-3">01 / Philosophy</span>
            <h3 className="font-display text-3xl text-[#F5F5F0] mb-3">SKIN AS LIVING ARCHITECTURE</h3>
            <p className="text-sm text-[#A3A3A3] leading-relaxed">
              A great tattoo never fights the body—it amplifies it. Every line is mapped to muscular movement, bone structure, and natural aging over decades.
            </p>
          </div>
          <div className="bg-[#171717] border border-white/10 p-8">
            <span className="text-xs uppercase tracking-[0.2em] text-[#C6A56B] block mb-3">02 / Mission</span>
            <h3 className="font-display text-3xl text-[#F5F5F0] mb-3">ELEVATING PERMANENT ART</h3>
            <p className="text-sm text-[#A3A3A3] leading-relaxed">
              To empower individuals to wear deeply personal, one-of-a-kind fine art created in an environment of total trust, respect, and technical mastery.
            </p>
          </div>
          <div className="bg-[#171717] border border-white/10 p-8">
            <span className="text-xs uppercase tracking-[0.2em] text-[#C6A56B] block mb-3">03 / Environment</span>
            <h3 className="font-display text-3xl text-[#F5F5F0] mb-3">PRIVATE SANCTUARY SUITES</h3>
            <p className="text-sm text-[#A3A3A3] leading-relaxed">
              Acoustic dampening, ergonomic hydraulic beds, curated ambient lighting, and private partitions ensure maximum comfort during multi-hour sessions.
            </p>
          </div>
        </div>

        {/* Hospital-Grade Hygiene & Safety Standards */}
        <div className="bg-[#171717] border border-white/10 p-8 sm:p-12 mb-20">
          <div className="max-w-3xl mb-10">
            <span className="text-xs uppercase tracking-[0.25em] text-[#C6A56B] block mb-2">
              Zero-Compromise Safety
            </span>
            <h2 className="font-display text-4xl sm:text-5xl text-[#F5F5F0]">
              CLINICAL HYGIENE & STERILIZATION PROTOCOLS
            </h2>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              {
                title: '100% Single-Use Cartridges',
                desc: 'Individually blister-packed, EO-gas sterilized membrane cartridges opened directly in front of you.'
              },
              {
                title: 'EU-REACH Archival Pigments',
                desc: 'Vegan, heavy-metal-free, hypoallergenic inks batch-tested for purity and enduring color stability.'
              },
              {
                title: 'Full Barrier Protection',
                desc: 'Every machine, power supply, lamp, and workstation surface is wrapped in medical barrier film per session.'
              },
              {
                title: 'Certified Bloodborne Specialists',
                desc: 'Every resident artist maintains active health department licensing and annual pathogen certification.'
              }
            ].map((item, idx) => (
              <div key={idx} className="bg-[#0A0A0A] border border-white/10 p-6">
                <ShieldCheck className="w-6 h-6 text-[#C6A56B] mb-4" />
                <h4 className="font-display text-2xl text-[#F5F5F0] mb-2">{item.title}</h4>
                <p className="text-xs text-[#A3A3A3] leading-relaxed">{item.desc}</p>
              </div>
            ))}
          </div>
        </div>

        <div className="text-center">
          <button
            onClick={() => navigateTo('booking')}
            className="bg-[#C6A56B] hover:bg-[#d6b77e] text-[#0A0A0A] font-bold text-xs uppercase tracking-[0.22em] px-10 py-5"
          >
            Schedule Your Private Consultation
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 7. PAGE 4: PORTFOLIO / GALLERY PAGE
// ============================================================================
function PortfolioPage({ portfolio, navigateTo, setLightboxItem }) {
  const [selectedCategory, setSelectedCategory] = useState('All');

  const categories = [
    'All',
    'Black & Grey',
    'Realism',
    'Fine Line',
    'Traditional',
    'Japanese',
    'Geometric',
    'Cover-Ups',
    'Full-Color'
  ];

  const filtered = useMemo(() => {
    if (selectedCategory === 'All') return portfolio;
    return portfolio.filter((p) => p.category === selectedCategory);
  }, [portfolio, selectedCategory]);

  return (
    <div className="py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mb-12">
          <span className="text-xs uppercase tracking-[0.25em] text-[#C6A56B] block mb-3">
            Selected Works
          </span>
          <h1 className="font-display text-6xl sm:text-7xl text-[#F5F5F0] mb-4">
            STUDIO PORTFOLIO
          </h1>
          <p className="text-base text-[#A3A3A3]">
            Explore recent healed and fresh commissions across our resident artists. Select any piece to inspect session details and artist attribution.
          </p>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap gap-2.5 mb-12 pb-6 border-b border-white/10">
          {categories.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-4 py-2.5 text-xs uppercase tracking-[0.16em] border transition-all ${
                selectedCategory === cat
                  ? 'bg-[#C6A56B] text-[#0A0A0A] border-[#C6A56B] font-bold'
                  : 'bg-[#171717] text-[#A3A3A3] border-white/10 hover:border-[#C6A56B]/50 hover:text-[#F5F5F0]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Masonry-Inspired Responsive Grid */}
        {filtered.length === 0 ? (
          <div className="bg-[#171717] border border-white/10 p-16 text-center text-[#A3A3A3]">
            No artworks currently listed under "{selectedCategory}". Try selecting another style filter.
          </div>
        ) : (
          <div className="columns-1 sm:columns-2 lg:columns-3 gap-6 space-y-6">
            {filtered.map((item) => (
              <div
                key={item.id}
                onClick={() => setLightboxItem(item)}
                className="break-inside-avoid group relative bg-[#171717] border border-white/10 hover:border-[#C6A56B] overflow-hidden cursor-pointer transition-all"
              >
                <img
                  src={item.image}
                  alt={item.title}
                  className="w-full h-auto object-cover group-hover:scale-105 transition-transform duration-700"
                />
                <div className="p-5 bg-[#171717]">
                  <div className="flex items-center justify-between text-[11px] uppercase tracking-widest text-[#C6A56B] mb-1">
                    <span>{item.category}</span>
                    <span>{item.artistName}</span>
                  </div>
                  <h3 className="font-display text-2xl text-[#F5F5F0]">{item.title}</h3>
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Bottom CTA */}
        <div className="mt-20 bg-[#171717] border border-white/10 p-10 text-center space-y-5">
          <h2 className="font-display text-4xl sm:text-5xl text-[#F5F5F0]">
            INSPIRED TO CREATE YOUR OWN PIECE?
          </h2>
          <p className="text-sm text-[#A3A3A3] max-w-xl mx-auto">
            Upload reference photos directly in our booking wizard and match with the ideal resident specialist.
          </p>
          <button
            onClick={() => navigateTo('booking')}
            className="bg-[#C6A56B] hover:bg-[#d6b77e] text-[#0A0A0A] font-bold text-xs uppercase tracking-[0.2em] px-9 py-4"
          >
            Book Your Custom Tattoo
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 8. PAGE 5: OUR ARTISTS & INDIVIDUAL ARTIST PROFILE PAGE
// ============================================================================
function ArtistsPage({ artists, portfolio, navigateTo }) {
  return (
    <div className="py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mb-16">
          <span className="text-xs uppercase tracking-[0.25em] text-[#C6A56B] block mb-3">
            Resident Roster
          </span>
          <h1 className="font-display text-6xl sm:text-7xl text-[#F5F5F0] mb-4">
            MEET OUR ARTISTS
          </h1>
          <p className="text-base text-[#A3A3A3]">
            Each resident artist at our studio brings a distinct fine-art pedigree and specialized technical mastery. Explore individual portfolios or book directly with your preferred artist.
          </p>
        </div>

        <div className="space-y-16">
          {artists.map((artist) => {
            const artistWorks = portfolio.filter((p) => p.artistId === artist.id).slice(0, 3);
            return (
              <div
                key={artist.id}
                className="bg-[#171717] border border-white/10 p-6 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center"
              >
                <div className="lg:col-span-4">
                  <div className="relative h-96 overflow-hidden border border-white/10">
                    <img
                      src={artist.portrait}
                      alt={artist.name}
                      className="w-full h-full object-cover"
                    />
                  </div>
                </div>

                <div className="lg:col-span-8 space-y-5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <span className="text-xs uppercase tracking-[0.2em] text-[#C6A56B]">
                        {artist.role} • {artist.experience} Experience
                      </span>
                      <h2 className="font-display text-4xl sm:text-5xl text-[#F5F5F0] mt-1">
                        {artist.name}
                      </h2>
                    </div>
                    <span className="text-xs text-[#A3A3A3] border border-white/10 px-3 py-1.5">
                      {artist.instagram}
                    </span>
                  </div>

                  <p className="text-sm sm:text-base text-[#A3A3A3] leading-relaxed">
                    {artist.bio}
                  </p>

                  <div className="flex flex-wrap gap-2">
                    {(artist.specialties || []).map((spec, i) => (
                      <span
                        key={i}
                        className="text-xs uppercase tracking-wider bg-[#0A0A0A] border border-[#C6A56B]/40 text-[#C6A56B] px-3 py-1"
                      >
                        {spec}
                      </span>
                    ))}
                  </div>

                  {/* Mini Portfolio Strip */}
                  {artistWorks.length > 0 && (
                    <div className="grid grid-cols-3 gap-3 pt-2">
                      {artistWorks.map((w) => (
                        <img
                          key={w.id}
                          src={w.image}
                          alt={w.title}
                          className="h-24 w-full object-cover border border-white/10"
                        />
                      ))}
                    </div>
                  )}

                  <div className="pt-3 flex flex-wrap gap-4">
                    <button
                      onClick={() => navigateTo('artist-detail', { artistId: artist.id })}
                      className="border border-white/20 hover:border-[#C6A56B] text-[#F5F5F0] text-xs uppercase tracking-[0.2em] px-6 py-3.5 transition-colors"
                    >
                      View Full Artist Profile
                    </button>
                    <button
                      onClick={() => navigateTo('booking', { bookingPreset: { serviceId: '', artistId: artist.id } })}
                      className="bg-[#C6A56B] hover:bg-[#d6b77e] text-[#0A0A0A] font-bold text-xs uppercase tracking-[0.2em] px-6 py-3.5 transition-colors"
                    >
                      Book With {artist.name.split(' ')[0]}
                    </button>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

function ArtistDetailPage({ artist, portfolio, testimonials, navigateTo, setLightboxItem }) {
  if (!artist) return null;
  const artistWorks = portfolio.filter((p) => p.artistId === artist.id);
  const artistReviews = testimonials.filter((t) => t.artistName === artist.name);

  return (
    <div className="py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <button
          onClick={() => navigateTo('artists')}
          className="text-xs uppercase tracking-[0.2em] text-[#A3A3A3] hover:text-[#C6A56B] flex items-center gap-2 mb-8"
        >
          <ChevronLeft className="w-4 h-4" />
          <span>Back to All Artists</span>
        </button>

        {/* Artist Profile Header */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-start mb-20">
          <div className="lg:col-span-5">
            <div className="border border-white/15 bg-[#171717] overflow-hidden">
              <img
                src={artist.portrait}
                alt={artist.name}
                className="w-full h-[500px] object-cover"
              />
            </div>
          </div>

          <div className="lg:col-span-7 space-y-6">
            <div className="inline-block border border-[#C6A56B]/40 px-3 py-1 text-xs uppercase tracking-[0.2em] text-[#C6A56B]">
              {artist.role} • {artist.experience}
            </div>
            <h1 className="font-display text-6xl sm:text-7xl text-[#F5F5F0] leading-none">
              {artist.name}
            </h1>
            <div className="flex items-center gap-4 text-sm text-[#A3A3A3]">
              <span className="flex items-center gap-1 text-[#C6A56B]">
                <Star className="w-4 h-4 fill-[#C6A56B]" />
                {artist.rating || '5.0'} ({artist.reviewCount || 95} Verified Sessions)
              </span>
              <span>•</span>
              <span>{artist.instagram}</span>
            </div>

            <p className="text-base text-[#A3A3A3] leading-relaxed">{artist.bio}</p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
              <div className="bg-[#171717] border border-white/10 p-5">
                <h4 className="text-xs uppercase tracking-widest text-[#C6A56B] mb-2">Specialties</h4>
                <p className="text-sm text-[#F5F5F0]">{(artist.specialties || []).join(' • ')}</p>
              </div>
              <div className="bg-[#171717] border border-white/10 p-5">
                <h4 className="text-xs uppercase tracking-widest text-[#C6A56B] mb-2">Signature Techniques</h4>
                <p className="text-sm text-[#F5F5F0]">{(artist.signatureStyles || ['Custom Stencil', 'Archival Shading']).join(' • ')}</p>
              </div>
            </div>

            <div className="pt-4">
              <button
                onClick={() => navigateTo('booking', { bookingPreset: { serviceId: '', artistId: artist.id } })}
                className="bg-[#C6A56B] hover:bg-[#d6b77e] text-[#0A0A0A] font-bold text-xs uppercase tracking-[0.22em] px-10 py-5"
              >
                Book Session With {artist.name}
              </button>
            </div>
          </div>
        </div>

        {/* Dedicated Portfolio */}
        <div className="mb-20">
          <h2 className="font-display text-4xl sm:text-5xl text-[#F5F5F0] mb-8">
            SELECTED WORKS BY {artist.name.toUpperCase()}
          </h2>
          {artistWorks.length === 0 ? (
            <p className="text-sm text-[#A3A3A3]">More works being cataloged soon.</p>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
              {artistWorks.map((item) => (
                <div
                  key={item.id}
                  onClick={() => setLightboxItem(item)}
                  className="bg-[#171717] border border-white/10 hover:border-[#C6A56B] overflow-hidden cursor-pointer group"
                >
                  <div className="h-80 overflow-hidden">
                    <img
                      src={item.image}
                      alt={item.title}
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
                    />
                  </div>
                  <div className="p-5">
                    <span className="text-[11px] uppercase tracking-widest text-[#C6A56B]">{item.category}</span>
                    <h3 className="font-display text-2xl text-[#F5F5F0] mt-1">{item.title}</h3>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Client Testimonials for this Artist */}
        {artistReviews.length > 0 && (
          <div>
            <h3 className="font-display text-3xl text-[#F5F5F0] mb-6">CLIENT ENDORSEMENTS</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {artistReviews.map((rev) => (
                <div key={rev.id} className="bg-[#171717] border border-white/10 p-6">
                  <p className="text-sm text-[#F5F5F0]/90 italic mb-4">"{rev.quote}"</p>
                  <span className="text-xs uppercase tracking-wider text-[#C6A56B]">— {rev.clientName}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// ============================================================================
// 9. PAGE 6: CONTACT PAGE
// ============================================================================
function ContactPage({ settings, db, appId, triggerToast, navigateTo }) {
  const [form, setForm] = useState({
    fullName: '',
    email: '',
    phone: '',
    subject: 'Custom Tattoo Inquiry',
    message: ''
  });
  const [submitting, setSubmitting] = useState(false);
  const [newsletterEmail, setNewsletterEmail] = useState('');

  const handleInquirySubmit = async (e) => {
    e.preventDefault();
    if (!form.fullName || !form.email || !form.message) {
      triggerToast('Please complete your name, email, and message.', 'error');
      return;
    }
    setSubmitting(true);
    try {
      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'inquiries'), {
        ...form,
        status: 'Unread',
        createdAt: new Date().toISOString()
      });
      triggerToast('Inquiry sent! Our studio concierge will reply within 24 hours.');
      setForm({ fullName: '', email: '', phone: '', subject: 'Custom Tattoo Inquiry', message: '' });
    } catch (err) {
      console.error(err);
      triggerToast('Failed to send message. Please try again.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleNewsletter = async (e) => {
    e.preventDefault();
    if (!newsletterEmail) return;
    try {
      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'inquiries'), {
        fullName: 'Newsletter Subscriber',
        email: newsletterEmail,
        phone: '',
        subject: 'Newsletter Subscription',
        message: 'Subscribed to guest artist announcements and studio releases.',
        status: 'Unread',
        createdAt: new Date().toISOString()
      });
      triggerToast(`Welcome to the ${settings.studioName} inner circle.`);
      setNewsletterEmail('');
    } catch (err) {
      console.error(err);
    }
  };

  return (
    <div className="py-20">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="max-w-3xl mb-16">
          <span className="text-xs uppercase tracking-[0.25em] text-[#C6A56B] block mb-3">
            Concierge & Location
          </span>
          <h1 className="font-display text-6xl sm:text-7xl text-[#F5F5F0] mb-4">
            LET'S TALK ABOUT YOUR NEXT TATTOO.
          </h1>
          <p className="text-base text-[#A3A3A3]">
            Have a question regarding custom sizing, cover-up feasibility, or guest artist residencies? Reach out directly or book your session online.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          {/* Contact Details & Dark Map */}
          <div className="lg:col-span-5 space-y-8">
            <div className="bg-[#171717] border border-white/10 p-8 space-y-6">
              <div>
                <h3 className="font-display text-2xl text-[#F5F5F0] mb-1">STUDIO ADDRESS</h3>
                <p className="text-sm text-[#A3A3A3] flex items-start gap-2.5">
                  <MapPin className="w-4 h-4 text-[#C6A56B] shrink-0 mt-1" />
                  <a href={mapsLink(settings.address)} target="_blank" rel="noopener noreferrer" className="hover:text-[#C6A56B] transition-colors">
                    {settings.address}
                  </a>
                </p>
              </div>
              <div className="space-y-1.5">
                <h3 className="font-display text-2xl text-[#F5F5F0] mb-1">DIRECT CONTACT</h3>
                {settings.phone && (
                  <p className="text-sm text-[#A3A3A3] flex items-center gap-2.5">
                    <Phone className="w-4 h-4 text-[#C6A56B]" />
                    <a href={phoneHref(settings.phone)} className="hover:text-[#C6A56B] transition-colors">{settings.phone}</a>
                  </p>
                )}
                {settings.email && (
                  <p className="text-sm text-[#A3A3A3] flex items-center gap-2.5">
                    <Mail className="w-4 h-4 text-[#C6A56B]" />
                    <a href={mailHref(settings.email)} className="hover:text-[#C6A56B] transition-colors break-all">{settings.email}</a>
                  </p>
                )}
                {settings.whatsapp && (
                  <p className="text-sm text-[#A3A3A3] flex items-center gap-2.5">
                    <MessageCircle className="w-4 h-4 text-[#C6A56B]" />
                    <a
                      href={whatsappHref(settings.whatsapp, `Hello ${settings.studioName}, I would like to inquire about a custom tattoo session.`)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:text-[#C6A56B] transition-colors"
                    >
                      Message us on WhatsApp
                    </a>
                  </p>
                )}
                {settings.instagram && (
                  <p className="text-sm text-[#A3A3A3] flex items-center gap-2.5">
                    <Instagram className="w-4 h-4 text-[#C6A56B]" />
                    <a href={instagramUrl(settings.instagram)} target="_blank" rel="noopener noreferrer" className="hover:text-[#C6A56B] transition-colors">
                      {settings.instagram}
                    </a>
                  </p>
                )}
                {settings.facebook && (
                  <p className="text-sm text-[#A3A3A3] flex items-center gap-2.5">
                    <Facebook className="w-4 h-4 text-[#C6A56B]" />
                    <a href={facebookUrl(settings.facebook)} target="_blank" rel="noopener noreferrer" className="hover:text-[#C6A56B] transition-colors">
                      {settings.facebook}
                    </a>
                  </p>
                )}
              </div>
              <div>
                <h3 className="font-display text-2xl text-[#F5F5F0] mb-1">OPERATING HOURS</h3>
                <p className="text-sm text-[#A3A3A3] flex items-start gap-2.5">
                  <Clock className="w-4 h-4 text-[#C6A56B] shrink-0 mt-1" />
                  <span>{settings.hours}</span>
                </p>
              </div>
            </div>

            {/* Interactive Dark-Styled Google Maps Embed */}
            <div className="bg-[#171717] border border-white/10 overflow-hidden h-64 relative">
              <iframe
                key={settings.address}
                title="Studio Location Map"
                src={mapsEmbed(settings.address)}
                loading="lazy"
                className="w-full h-full filter invert hue-rotate-180 contrast-90 opacity-85"
              />
            </div>

            {/* Newsletter Box */}
            <form onSubmit={handleNewsletter} className="bg-[#171717] border border-white/10 p-6 space-y-3">
              <h4 className="font-display text-2xl text-[#F5F5F0]">GUEST ARTIST & FLASH RELEASES</h4>
              <p className="text-xs text-[#A3A3A3]">Receive priority booking access when international guest masters visit our studio.</p>
              <div className="flex gap-2">
                <input
                  type="email"
                  required
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Enter your email"
                  className="flex-1 bg-[#0A0A0A] border border-white/15 px-3.5 py-2.5 text-sm text-[#F5F5F0] focus:border-[#C6A56B] focus:outline-none"
                />
                <button
                  type="submit"
                  className="bg-[#C6A56B] text-[#0A0A0A] font-bold text-xs uppercase tracking-wider px-5 py-2.5"
                >
                  Join
                </button>
              </div>
            </form>
          </div>

          {/* Contact Inquiry Form */}
          <div className="lg:col-span-7">
            <form
              onSubmit={handleInquirySubmit}
              className="bg-[#171717] border border-white/10 p-8 sm:p-10 space-y-6"
            >
              <h2 className="font-display text-4xl text-[#F5F5F0]">SEND A DIRECT MESSAGE</h2>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">
                    Full Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={form.fullName}
                    onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                    placeholder="Alex Mercer"
                    className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3.5 text-sm text-[#F5F5F0] focus:border-[#C6A56B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="alex@example.com"
                    className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3.5 text-sm text-[#F5F5F0] focus:border-[#C6A56B] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">
                    Phone Number
                  </label>
                  <input
                    type="tel"
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+1 (555) 000-0000"
                    className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3.5 text-sm text-[#F5F5F0] focus:border-[#C6A56B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">
                    Subject
                  </label>
                  <select
                    value={form.subject}
                    onChange={(e) => setForm({ ...form, subject: e.target.value })}
                    className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3.5 text-sm text-[#F5F5F0] focus:border-[#C6A56B] focus:outline-none"
                  >
                    <option>Custom Tattoo Inquiry</option>
                    <option>Cover-Up Evaluation</option>
                    <option>Pricing & Session Estimate</option>
                    <option>Press / Collaboration</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">
                  Message *
                </label>
                <textarea
                  rows={5}
                  required
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  placeholder="Tell us about your tattoo idea, placement, or questions..."
                  className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3.5 text-sm text-[#F5F5F0] focus:border-[#C6A56B] focus:outline-none"
                />
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-4 pt-2">
                <button
                  type="submit"
                  disabled={submitting}
                  className="w-full sm:w-auto bg-[#C6A56B] hover:bg-[#d6b77e] text-[#0A0A0A] font-bold text-xs uppercase tracking-[0.22em] px-10 py-4 transition-colors disabled:opacity-50"
                >
                  {submitting ? 'Sending...' : 'Send Inquiry'}
                </button>
                <button
                  type="button"
                  onClick={() => navigateTo('booking')}
                  className="text-xs uppercase tracking-widest text-[#C6A56B] hover:underline"
                >
                  Ready to pick a date? Go to Booking →
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 10. 6-STEP ONLINE BOOKING SYSTEM (WITH DOUBLE-BOOKING PREVENTION)
// ============================================================================
function BookingPage({
  settings,
  services,
  artists,
  bookings,
  blockedSlots,
  bookingPreset,
  db,
  appId,
  triggerToast,
  navigateTo
}) {
  const [step, setStep] = useState(1);
  const [submitting, setSubmitting] = useState(false);
  const [confirmedBooking, setConfirmedBooking] = useState(null);

  // Default tomorrow's date in YYYY-MM-DD
  const tomorrowStr = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() + 1);
    return d.toISOString().split('T')[0];
  }, []);

  const [formData, setFormData] = useState({
    serviceId: bookingPreset.serviceId || (services[0]?.id || ''),
    artistId: bookingPreset.artistId || 'no-preference',
    concept: '',
    placement: BODY_PLACEMENTS[0],
    size: 'Medium (10–18 cm / 4–7 in)',
    colorPreference: 'Black & Grey',
    referenceImage: '',
    referenceFileName: '',
    additionalNotes: '',
    date: tomorrowStr,
    timeSlot: '',
    alternativeDates: '',
    clientName: '',
    clientEmail: '',
    clientPhone: '',
    agreedTerms: false
  });

  // Sync preset if user clicked "Book This Service" or "Book With Artist"
  useEffect(() => {
    setFormData((prev) => ({
      ...prev,
      serviceId: bookingPreset.serviceId || prev.serviceId || (services[0]?.id || ''),
      artistId: bookingPreset.artistId || prev.artistId || 'no-preference'
    }));
  }, [bookingPreset, services]);

  const selectedService = services.find((s) => s.id === formData.serviceId);
  const selectedArtist = artists.find((a) => a.id === formData.artistId);

  // REAL-TIME DOUBLE BOOKING PREVENTION LOGIC
  const unavailableSlotsForDate = useMemo(() => {
    const taken = new Set();

    // Check existing non-cancelled bookings in Firestore
    bookings.forEach((b) => {
      if (b.date === formData.date && b.status !== 'Cancelled') {
        if (formData.artistId === 'no-preference') {
          // If no preference, slot is only blocked if ALL artists are booked for that slot
          const artistsBookedAtSlot = bookings.filter(
            (x) => x.date === formData.date && x.timeSlot === b.timeSlot && x.status !== 'Cancelled'
          );
          if (artistsBookedAtSlot.length >= artists.length) {
            taken.add(b.timeSlot);
          }
        } else if (b.artistId === formData.artistId || b.artistId === 'no-preference') {
          taken.add(b.timeSlot);
        }
      }
    });

    // Check admin-blocked dates/slots
    blockedSlots.forEach((blk) => {
      if (blk.date === formData.date) {
        if (!blk.artistId || blk.artistId === 'all' || blk.artistId === formData.artistId) {
          if (!blk.timeSlot || blk.timeSlot === 'ALL_DAY') {
            TIME_SLOTS.forEach((ts) => taken.add(ts));
          } else {
            taken.add(blk.timeSlot);
          }
        }
      }
    });

    return taken;
  }, [bookings, blockedSlots, formData.date, formData.artistId, artists.length]);

  // Handle Reference Image Upload (Compressed Base64 Data URL for Firestore document compatibility)
  const handleImageUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 4 * 1024 * 1024) {
      triggerToast('Please select a reference image under 4MB.', 'error');
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        const maxDim = 650;
        let w = img.width;
        let h = img.height;
        if (w > maxDim || h > maxDim) {
          if (w > h) {
            h = Math.round((h * maxDim) / w);
            w = maxDim;
          } else {
            w = Math.round((w * maxDim) / h);
            h = maxDim;
          }
        }
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, w, h);
        const compressedDataUrl = canvas.toDataURL('image/jpeg', 0.72);
        setFormData((prev) => ({
          ...prev,
          referenceImage: compressedDataUrl,
          referenceFileName: file.name
        }));
        triggerToast('Reference image uploaded and attached.');
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
  };

  // Validate Step Transitions
  const goNextStep = () => {
    if (step === 1 && !formData.serviceId) {
      triggerToast('Please select a tattoo service.', 'error');
      return;
    }
    if (step === 3 && !formData.concept.trim()) {
      triggerToast('Please describe your tattoo idea or concept.', 'error');
      return;
    }
    if (step === 4) {
      if (!formData.date || !formData.timeSlot) {
        triggerToast('Please choose an available date and time slot.', 'error');
        return;
      }
      if (unavailableSlotsForDate.has(formData.timeSlot)) {
        triggerToast('That time slot was just reserved. Please select another slot.', 'error');
        return;
      }
    }
    if (step === 5) {
      if (!formData.clientName.trim() || !formData.clientEmail.trim() || !formData.clientPhone.trim()) {
        triggerToast('Please provide your full name, email, and phone number.', 'error');
        return;
      }
    }
    setStep((s) => Math.min(6, s + 1));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Final Booking Submission to Firestore
  const handleFinalSubmit = async () => {
    if (!formData.agreedTerms) {
      triggerToast('Please acknowledge the studio policy & deposit terms.', 'error');
      return;
    }
    if (unavailableSlotsForDate.has(formData.timeSlot)) {
      triggerToast('Selected time slot is no longer available. Please pick another.', 'error');
      setStep(4);
      return;
    }

    setSubmitting(true);
    try {
      const refCode = `INK-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const payload = {
        referenceCode: refCode,
        serviceId: formData.serviceId,
        serviceTitle: selectedService?.title || 'Custom Tattoo',
        artistId: formData.artistId,
        artistName: selectedArtist?.name || 'Studio Match (No Preference)',
        concept: formData.concept,
        placement: formData.placement,
        size: formData.size,
        colorPreference: formData.colorPreference,
        referenceImage: formData.referenceImage,
        additionalNotes: formData.additionalNotes,
        date: formData.date,
        timeSlot: formData.timeSlot,
        alternativeDates: formData.alternativeDates,
        clientName: formData.clientName,
        clientEmail: formData.clientEmail,
        clientPhone: formData.clientPhone,
        status: 'Pending',
        createdAt: new Date().toISOString()
      };

      await addDoc(collection(db, 'artifacts', appId, 'public', 'data', 'bookings'), payload);
      setConfirmedBooking(payload);
      triggerToast(`Appointment ${refCode} confirmed and logged!`);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      console.error('Booking error:', err);
      triggerToast('Error submitting booking. Please check your connection.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  // BOOKING CONFIRMATION VIEW
  if (confirmedBooking) {
    return (
      <div className="py-20">
        <div className="max-w-3xl mx-auto px-4 sm:px-6">
          <div className="bg-[#171717] border border-[#C6A56B] p-8 sm:p-12 space-y-8">
            <div className="flex items-center gap-4">
              <div className="w-14 h-14 bg-[#C6A56B] text-[#0A0A0A] flex items-center justify-center shrink-0">
                <CheckCircle2 className="w-8 h-8" />
              </div>
              <div>
                <span className="text-xs uppercase tracking-[0.25em] text-[#C6A56B]">
                  Reservation Received • Email Dispatched
                </span>
                <h1 className="font-display text-4xl sm:text-5xl text-[#F5F5F0] mt-1">
                  BOOKING CONFIRMED
                </h1>
              </div>
            </div>

            <div className="bg-[#0A0A0A] border border-white/10 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <span className="text-xs uppercase tracking-widest text-[#A3A3A3] block">
                  Unique Booking Reference
                </span>
                <span className="font-display text-3xl text-[#C6A56B] tracking-wider">
                  {confirmedBooking.referenceCode}
                </span>
              </div>
              <span className="inline-block px-3 py-1 bg-[#C6A56B]/15 border border-[#C6A56B] text-[#C6A56B] text-xs uppercase tracking-widest">
                Status: {confirmedBooking.status}
              </span>
            </div>

            <p className="text-sm text-[#A3A3A3] leading-relaxed">
              Thank you, <strong className="text-[#F5F5F0]">{confirmedBooking.clientName}</strong>. A confirmation dossier has been sent to <strong className="text-[#F5F5F0]">{confirmedBooking.clientEmail}</strong> and our studio manager has been notified. Your artist will review your concept and reference notes prior to your session.
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 border-t border-b border-white/10 py-6 text-sm">
              <div>
                <span className="text-xs text-[#A3A3A3] block">Service</span>
                <span className="text-[#F5F5F0] font-medium">{confirmedBooking.serviceTitle}</span>
              </div>
              <div>
                <span className="text-xs text-[#A3A3A3] block">Artist</span>
                <span className="text-[#F5F5F0] font-medium">{confirmedBooking.artistName}</span>
              </div>
              <div>
                <span className="text-xs text-[#A3A3A3] block">Date & Time</span>
                <span className="text-[#C6A56B] font-semibold">
                  {confirmedBooking.date} at {confirmedBooking.timeSlot}
                </span>
              </div>
              <div>
                <span className="text-xs text-[#A3A3A3] block">Placement & Scale</span>
                <span className="text-[#F5F5F0] font-medium">
                  {confirmedBooking.placement} ({confirmedBooking.size})
                </span>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-4">
              <button
                onClick={() => navigateTo('home')}
                className="flex-1 bg-[#C6A56B] text-[#0A0A0A] font-bold text-xs uppercase tracking-[0.2em] py-4"
              >
                Return to Studio Home
              </button>
              <button
                onClick={() => {
                  setConfirmedBooking(null);
                  setStep(1);
                }}
                className="flex-1 border border-white/20 text-[#F5F5F0] text-xs uppercase tracking-[0.2em] py-4"
              >
                Book Another Session
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  const stepsList = [
    { num: 1, title: 'Service' },
    { num: 2, title: 'Artist' },
    { num: 3, title: 'Details' },
    { num: 4, title: 'Schedule' },
    { num: 5, title: 'Contact' },
    { num: 6, title: 'Review' }
  ];

  return (
    <div className="py-16 sm:py-20">
      <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Header */}
        <div className="mb-10">
          <span className="text-xs uppercase tracking-[0.25em] text-[#C6A56B] block mb-2">
            Private Appointment Reservation
          </span>
          <h1 className="font-display text-5xl sm:text-6xl text-[#F5F5F0]">
            BOOK YOUR TATTOO SESSION
          </h1>
        </div>

        {/* 6-Step Progress Indicator */}
        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2 mb-10">
          {stepsList.map((s) => (
            <button
              key={s.num}
              onClick={() => s.num < step && setStep(s.num)}
              disabled={s.num > step}
              className={`p-3 border text-left transition-all ${
                step === s.num
                  ? 'bg-[#C6A56B] text-[#0A0A0A] border-[#C6A56B]'
                  : s.num < step
                  ? 'bg-[#171717] text-[#F5F5F0] border-[#C6A56B]/50 cursor-pointer'
                  : 'bg-[#111111] text-[#A3A3A3]/50 border-white/10 cursor-not-allowed'
              }`}
            >
              <span className="text-[10px] uppercase tracking-widest block font-bold">
                Step 0{s.num}
              </span>
              <span className="text-xs font-semibold">{s.title}</span>
            </button>
          ))}
        </div>

        {/* Step Card Container */}
        <div className="bg-[#171717] border border-white/10 p-6 sm:p-10">
          {/* STEP 1: SELECT TATTOO SERVICE */}
          {step === 1 && (
            <div className="space-y-6">
              <h2 className="font-display text-3xl sm:text-4xl text-[#F5F5F0]">
                STEP 1: SELECT YOUR TATTOO SERVICE
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {services.map((srv) => {
                  const active = formData.serviceId === srv.id;
                  return (
                    <div
                      key={srv.id}
                      onClick={() => setFormData({ ...formData, serviceId: srv.id })}
                      className={`p-5 border cursor-pointer transition-all flex items-start justify-between gap-4 ${
                        active
                          ? 'bg-[#202020] border-[#C6A56B]'
                          : 'bg-[#0A0A0A] border-white/10 hover:border-white/30'
                      }`}
                    >
                      <div>
                        <h3 className="font-display text-2xl text-[#F5F5F0]">{srv.title}</h3>
                        <p className="text-xs text-[#C6A56B] mt-0.5 mb-2">
                          {srv.priceGuide} • {srv.duration}
                        </p>
                        <p className="text-xs text-[#A3A3A3] line-clamp-2">{srv.description}</p>
                      </div>
                      <div
                        className={`w-6 h-6 rounded-full border flex items-center justify-center shrink-0 mt-1 ${
                          active ? 'border-[#C6A56B] bg-[#C6A56B] text-[#0A0A0A]' : 'border-white/25'
                        }`}
                      >
                        {active && <Check className="w-3.5 h-3.5 stroke-[3]" />}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 2: SELECT YOUR ARTIST */}
          {step === 2 && (
            <div className="space-y-6">
              <h2 className="font-display text-3xl sm:text-4xl text-[#F5F5F0]">
                STEP 2: CHOOSE YOUR RESIDENT ARTIST
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                {/* No Preference Option */}
                <div
                  onClick={() => setFormData({ ...formData, artistId: 'no-preference' })}
                  className={`p-6 border cursor-pointer transition-all flex items-center gap-4 ${
                    formData.artistId === 'no-preference'
                      ? 'bg-[#202020] border-[#C6A56B]'
                      : 'bg-[#0A0A0A] border-white/10 hover:border-white/30'
                  }`}
                >
                  <div className="w-16 h-16 bg-[#171717] border border-[#C6A56B]/40 flex items-center justify-center shrink-0">
                    <Sparkles className="w-7 h-7 text-[#C6A56B]" />
                  </div>
                  <div>
                    <h3 className="font-display text-2xl text-[#F5F5F0]">NO PREFERENCE</h3>
                    <p className="text-xs text-[#C6A56B] mb-1">Concierge Artist Matching</p>
                    <p className="text-xs text-[#A3A3A3]">
                      Let our studio director match your concept with the ideal specialist.
                    </p>
                  </div>
                </div>

                {artists.map((artist) => {
                  const active = formData.artistId === artist.id;
                  return (
                    <div
                      key={artist.id}
                      onClick={() => setFormData({ ...formData, artistId: artist.id })}
                      className={`p-6 border cursor-pointer transition-all flex items-center gap-4 ${
                        active
                          ? 'bg-[#202020] border-[#C6A56B]'
                          : 'bg-[#0A0A0A] border-white/10 hover:border-white/30'
                      }`}
                    >
                      <img
                        src={artist.portrait}
                        alt={artist.name}
                        className="w-16 h-16 object-cover border border-white/15 shrink-0"
                      />
                      <div>
                        <h3 className="font-display text-2xl text-[#F5F5F0]">{artist.name}</h3>
                        <p className="text-xs text-[#C6A56B] mb-1">
                          {(artist.specialties || [])[0]} • {artist.experience}
                        </p>
                        <p className="text-xs text-[#A3A3A3] line-clamp-2">{artist.role}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 3: TATTOO DETAILS & REFERENCE UPLOAD */}
          {step === 3 && (
            <div className="space-y-6">
              <h2 className="font-display text-3xl sm:text-4xl text-[#F5F5F0]">
                STEP 3: TATTOO CONCEPT & SPECIFICATIONS
              </h2>

              <div>
                <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">
                  Tattoo Concept or Description *
                </label>
                <textarea
                  rows={4}
                  value={formData.concept}
                  onChange={(e) => setFormData({ ...formData, concept: e.target.value })}
                  placeholder="Describe the imagery, symbolism, mood, or story behind your piece..."
                  className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3.5 text-sm text-[#F5F5F0] focus:border-[#C6A56B] focus:outline-none"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-5">
                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">
                    Body Placement
                  </label>
                  <select
                    value={formData.placement}
                    onChange={(e) => setFormData({ ...formData, placement: e.target.value })}
                    className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3.5 text-sm text-[#F5F5F0] focus:border-[#C6A56B] focus:outline-none"
                  >
                    {BODY_PLACEMENTS.map((pl) => (
                      <option key={pl}>{pl}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">
                    Approximate Size
                  </label>
                  <select
                    value={formData.size}
                    onChange={(e) => setFormData({ ...formData, size: e.target.value })}
                    className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3.5 text-sm text-[#F5F5F0] focus:border-[#C6A56B] focus:outline-none"
                  >
                    <option>Small (5–9 cm / 2–3.5 in)</option>
                    <option>Medium (10–18 cm / 4–7 in)</option>
                    <option>Large (19–30 cm / 7.5–12 in)</option>
                    <option>Full Sleeve / Backpiece (30+ cm)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">
                    Color Palette
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    {['Black & Grey', 'Full Color'].map((col) => (
                      <button
                        type="button"
                        key={col}
                        onClick={() => setFormData({ ...formData, colorPreference: col })}
                        className={`py-3.5 text-xs uppercase tracking-wider border font-semibold ${
                          formData.colorPreference === col
                            ? 'bg-[#C6A56B] text-[#0A0A0A] border-[#C6A56B]'
                            : 'bg-[#0A0A0A] text-[#A3A3A3] border-white/15'
                        }`}
                      >
                        {col}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              {/* Reference Image Upload */}
              <div>
                <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">
                  Upload Reference Image (Optional — Sketches, Inspiration, or Cover-Up Area)
                </label>
                <div className="border border-dashed border-white/25 bg-[#0A0A0A] p-6 flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <Upload className="w-6 h-6 text-[#C6A56B] shrink-0" />
                    <div>
                      <p className="text-sm text-[#F5F5F0]">
                        {formData.referenceFileName || 'Select JPG, PNG, or WebP reference file'}
                      </p>
                      <p className="text-xs text-[#A3A3A3]">Automatically optimized for artist review</p>
                    </div>
                  </div>
                  <label className="bg-[#171717] hover:bg-[#202020] border border-[#C6A56B]/50 text-[#C6A56B] text-xs uppercase tracking-widest px-5 py-3 cursor-pointer">
                    <span>Choose File</span>
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>
                {formData.referenceImage && (
                  <div className="mt-4 flex items-center gap-4">
                    <img
                      src={formData.referenceImage}
                      alt="Uploaded reference"
                      className="h-24 w-24 object-cover border border-[#C6A56B]"
                    />
                    <button
                      type="button"
                      onClick={() => setFormData({ ...formData, referenceImage: '', referenceFileName: '' })}
                      className="text-xs text-red-400 hover:underline"
                    >
                      Remove image
                    </button>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">
                  Additional Notes (Skin sensitivities, budget target, travel dates)
                </label>
                <input
                  type="text"
                  value={formData.additionalNotes}
                  onChange={(e) => setFormData({ ...formData, additionalNotes: e.target.value })}
                  placeholder="Optional notes for your artist..."
                  className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3.5 text-sm text-[#F5F5F0] focus:border-[#C6A56B] focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* STEP 4: SELECT APPOINTMENT DATE & REAL-TIME AVAILABLE SLOTS */}
          {step === 4 && (
            <div className="space-y-6">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <h2 className="font-display text-3xl sm:text-4xl text-[#F5F5F0]">
                  STEP 4: SELECT DATE & TIME SLOT
                </h2>
                <span className="text-xs text-[#C6A56B] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4" />
                  Live Availability Synced
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">
                    Preferred Appointment Date *
                  </label>
                  <input
                    type="date"
                    min={tomorrowStr}
                    value={formData.date}
                    onChange={(e) => setFormData({ ...formData, date: e.target.value, timeSlot: '' })}
                    className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-4 text-sm text-[#F5F5F0] focus:border-[#C6A56B] focus:outline-none"
                  />
                  <p className="text-xs text-[#A3A3A3] mt-3">
                    Showing live availability for{' '}
                    <strong className="text-[#F5F5F0]">
                      {selectedArtist ? selectedArtist.name : 'All Resident Artists'}
                    </strong>{' '}
                    on <strong className="text-[#C6A56B]">{formData.date}</strong>.
                  </p>
                </div>

                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">
                    Available Studio Windows *
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    {TIME_SLOTS.map((slot) => {
                      const isBooked = unavailableSlotsForDate.has(slot);
                      const isSelected = formData.timeSlot === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={isBooked}
                          onClick={() => setFormData({ ...formData, timeSlot: slot })}
                          className={`py-4 px-3 border text-xs uppercase tracking-wider font-semibold transition-all flex flex-col items-center justify-center gap-1 ${
                            isBooked
                              ? 'bg-[#0A0A0A]/50 border-white/5 text-[#A3A3A3]/35 cursor-not-allowed line-through'
                              : isSelected
                              ? 'bg-[#C6A56B] text-[#0A0A0A] border-[#C6A56B]'
                              : 'bg-[#0A0A0A] text-[#F5F5F0] border-white/15 hover:border-[#C6A56B]'
                          }`}
                        >
                          <span>{slot}</span>
                          <span className="text-[10px] font-normal">
                            {isBooked ? 'Reserved' : 'Available'}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">
                  Alternative Dates / Flexible Windows (Optional)
                </label>
                <input
                  type="text"
                  value={formData.alternativeDates}
                  onChange={(e) => setFormData({ ...formData, alternativeDates: e.target.value })}
                  placeholder="e.g., Also available Friday afternoons or next Saturday"
                  className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3.5 text-sm text-[#F5F5F0] focus:border-[#C6A56B] focus:outline-none"
                />
              </div>
            </div>
          )}

          {/* STEP 5: CLIENT INFORMATION */}
          {step === 5 && (
            <div className="space-y-6">
              <h2 className="font-display text-3xl sm:text-4xl text-[#F5F5F0]">
                STEP 5: CLIENT CONTACT DETAILS
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">
                    Full Legal Name *
                  </label>
                  <input
                    type="text"
                    required
                    value={formData.clientName}
                    onChange={(e) => setFormData({ ...formData, clientName: e.target.value })}
                    placeholder="Jordan Vance"
                    className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3.5 text-sm text-[#F5F5F0] focus:border-[#C6A56B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">
                    Email Address *
                  </label>
                  <input
                    type="email"
                    required
                    value={formData.clientEmail}
                    onChange={(e) => setFormData({ ...formData, clientEmail: e.target.value })}
                    placeholder="jordan@example.com"
                    className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3.5 text-sm text-[#F5F5F0] focus:border-[#C6A56B] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">
                    Mobile Phone *
                  </label>
                  <input
                    type="tel"
                    required
                    value={formData.clientPhone}
                    onChange={(e) => setFormData({ ...formData, clientPhone: e.target.value })}
                    placeholder="+63 900 000 0000"
                    className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3.5 text-sm text-[#F5F5F0] focus:border-[#C6A56B] focus:outline-none"
                  />
                </div>
              </div>
              <p className="text-xs text-[#A3A3A3]">
                Your contact information is strictly confidential and used exclusively for appointment confirmation, stencil approval, and aftercare follow-ups.
              </p>
            </div>
          )}

          {/* STEP 6: REVIEW & SUBMIT */}
          {step === 6 && (
            <div className="space-y-6">
              <h2 className="font-display text-3xl sm:text-4xl text-[#F5F5F0]">
                STEP 6: REVIEW & CONFIRM RESERVATION
              </h2>

              <div className="bg-[#0A0A0A] border border-white/10 p-6 sm:p-8 grid grid-cols-1 md:grid-cols-2 gap-6 text-sm">
                <div>
                  <span className="text-xs uppercase tracking-wider text-[#A3A3A3] block">Selected Service</span>
                  <span className="text-[#F5F5F0] font-semibold text-base">
                    {selectedService?.title} ({selectedService?.priceGuide})
                  </span>
                </div>
                <div>
                  <span className="text-xs uppercase tracking-wider text-[#A3A3A3] block">Resident Artist</span>
                  <span className="text-[#F5F5F0] font-semibold text-base">
                    {selectedArtist ? selectedArtist.name : 'No Preference (Studio Match)'}
                  </span>
                </div>
                <div>
                  <span className="text-xs uppercase tracking-wider text-[#A3A3A3] block">Date & Time Window</span>
                  <span className="text-[#C6A56B] font-semibold text-base">
                    {formData.date} • {formData.timeSlot}
                  </span>
                </div>
                <div>
                  <span className="text-xs uppercase tracking-wider text-[#A3A3A3] block">Placement, Size & Color</span>
                  <span className="text-[#F5F5F0]">
                    {formData.placement} • {formData.size} • {formData.colorPreference}
                  </span>
                </div>
                <div className="md:col-span-2">
                  <span className="text-xs uppercase tracking-wider text-[#A3A3A3] block">Concept Summary</span>
                  <p className="text-[#F5F5F0] mt-1">{formData.concept}</p>
                </div>
                <div>
                  <span className="text-xs uppercase tracking-wider text-[#A3A3A3] block">Client Contact</span>
                  <span className="text-[#F5F5F0]">
                    {formData.clientName} • {formData.clientEmail} • {formData.clientPhone}
                  </span>
                </div>
                {formData.referenceImage && (
                  <div>
                    <span className="text-xs uppercase tracking-wider text-[#A3A3A3] block mb-1">Attached Reference</span>
                    <img
                      src={formData.referenceImage}
                      alt="Reference preview"
                      className="h-16 w-16 object-cover border border-[#C6A56B]"
                    />
                  </div>
                )}
              </div>

              {/* Terms & Cancellation Acknowledgment */}
              <label className="flex items-start gap-3 cursor-pointer bg-[#0A0A0A] border border-white/10 p-4">
                <input
                  type="checkbox"
                  checked={formData.agreedTerms}
                  onChange={(e) => setFormData({ ...formData, agreedTerms: e.target.checked })}
                  className="mt-1 accent-[#C6A56B] w-4 h-4"
                />
                <span className="text-xs text-[#A3A3A3] leading-relaxed">
                  I confirm I am at least 18 years of age with valid government photo ID, and I acknowledge {settings.studioName}'s 48-hour rescheduling policy and custom artwork preparation terms.
                </span>
              </label>
            </div>
          )}

          {/* Wizard Navigation Buttons */}
          <div className="mt-10 pt-6 border-t border-white/10 flex items-center justify-between">
            {step > 1 ? (
              <button
                type="button"
                onClick={() => setStep((s) => s - 1)}
                className="border border-white/20 hover:border-[#C6A56B] text-[#F5F5F0] text-xs uppercase tracking-[0.2em] px-6 py-3.5 flex items-center gap-2"
              >
                <ChevronLeft className="w-4 h-4" />
                <span>Previous</span>
              </button>
            ) : (
              <div />
            )}

            {step < 6 ? (
              <button
                type="button"
                onClick={goNextStep}
                className="bg-[#C6A56B] hover:bg-[#d6b77e] text-[#0A0A0A] font-bold text-xs uppercase tracking-[0.2em] px-8 py-4 flex items-center gap-2"
              >
                <span>Continue</span>
                <ChevronRight className="w-4 h-4" />
              </button>
            ) : (
              <button
                type="button"
                disabled={submitting}
                onClick={handleFinalSubmit}
                className="bg-[#C6A56B] hover:bg-[#d6b77e] text-[#0A0A0A] font-bold text-xs uppercase tracking-[0.22em] px-10 py-4 flex items-center gap-2 disabled:opacity-50"
              >
                <CheckCircle2 className="w-4 h-4" />
                <span>{submitting ? 'Confirming Reservation...' : 'Confirm & Submit Booking'}</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

// ============================================================================
// 11. SECURE ADMIN DASHBOARD (ROLE-BASED ACCESS & FULL FIRESTORE CRUD)
// ============================================================================
function AdminDashboardPage({
  isAdminAuthenticated,
  setIsAdminAuthenticated,
  settings,
  services,
  artists,
  portfolio,
  bookings,
  inquiries,
  testimonials,
  blockedSlots,
  db,
  appId,
  triggerToast,
  navigateTo
}) {
  const [adminPasscode, setAdminPasscode] = useState('');
  const [activeTab, setActiveTab] = useState('bookings'); // bookings, artists, services, portfolio, inquiries, settings
  const [statusFilter, setStatusFilter] = useState('All');

  // Forms State for Admin CRUD
  const [newBlock, setNewBlock] = useState({ date: '', timeSlot: 'ALL_DAY', artistId: 'all', reason: '' });
  const [artistForm, setArtistForm] = useState({ name: '', role: '', experience: '8 Years', specialties: '', portrait: '', bio: '', instagram: '' });
  const [serviceForm, setServiceForm] = useState({ title: '', category: 'Custom', priceGuide: 'From $350 / Session', duration: '3 – 6 Hours', image: '', description: '', placements: 'Forearm, Arm, Back', featured: true });
  const [portfolioForm, setPortfolioForm] = useState({ title: '', category: 'Realism', artistId: artists[0]?.id || '', placement: '', sessions: '', image: '', description: '' });
  const [testimonialForm, setTestimonialForm] = useState({ clientName: '', service: '', artistName: artists[0]?.name || '', rating: 5, quote: '' });
  const [settingsForm, setSettingsForm] = useState(settings);

  useEffect(() => {
    setSettingsForm(settings);
  }, [settings]);

  const basePublic = ['artifacts', appId, 'public', 'data'];

  // Role-Based Login Screen
  if (!isAdminAuthenticated) {
    const handleLogin = (e) => {
      e.preventDefault();
      if (adminPasscode === 'AURELIA2026' || adminPasscode.toLowerCase() === 'admin') {
        setIsAdminAuthenticated(true);
        triggerToast('Authenticated as Studio Director.');
      } else {
        triggerToast('Invalid studio passcode. Try demo passcode: AURELIA2026', 'error');
      }
    };

    return (
      <div className="py-24 px-4">
        <div className="max-w-md mx-auto bg-[#171717] border border-white/15 p-8 sm:p-10 space-y-6">
          <div className="w-12 h-12 bg-[#0A0A0A] border border-[#C6A56B] flex items-center justify-center">
            <Lock className="w-5 h-5 text-[#C6A56B]" />
          </div>
          <div>
            <span className="text-xs uppercase tracking-[0.25em] text-[#C6A56B]">Restricted Access</span>
            <h1 className="font-display text-4xl text-[#F5F5F0] mt-1">STUDIO ADMIN PORTAL</h1>
            <p className="text-xs text-[#A3A3A3] mt-2">
              Authorized studio managers only. Enter your studio director passcode to manage bookings, artists, and live website content.
            </p>
          </div>

          <form onSubmit={handleLogin} className="space-y-4">
            <div>
              <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">
                Director Passcode
              </label>
              <input
                type="password"
                value={adminPasscode}
                onChange={(e) => setAdminPasscode(e.target.value)}
                placeholder="Enter passcode..."
                className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3.5 text-sm text-[#F5F5F0] focus:border-[#C6A56B] focus:outline-none"
              />
            </div>
            <button
              type="submit"
              className="w-full bg-[#C6A56B] hover:bg-[#d6b77e] text-[#0A0A0A] font-bold text-xs uppercase tracking-[0.2em] py-4"
            >
              Authenticate Session
            </button>
          </form>

          <div className="pt-4 border-t border-white/10 flex items-center justify-between text-xs">
            <span className="text-[#A3A3A3]">Demo Passcode: <code className="text-[#C6A56B]">AURELIA2026</code></span>
            <button
              type="button"
              onClick={() => {
                setIsAdminAuthenticated(true);
                triggerToast('Signed in via One-Click Demo Admin Mode.');
              }}
              className="text-[#C6A56B] hover:underline font-semibold"
            >
              Instant Demo Access →
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Booking Status Update
  const updateBookingStatus = async (bookingId, status) => {
    try {
      await updateDoc(doc(db, ...basePublic, 'bookings', bookingId), { status });
      triggerToast(`Booking marked as ${status}.`);
    } catch (err) {
      console.error(err);
      triggerToast('Failed to update status.', 'error');
    }
  };

  // Block Date/Slot
  const handleAddBlockedSlot = async (e) => {
    e.preventDefault();
    if (!newBlock.date) return;
    try {
      await addDoc(collection(db, ...basePublic, 'blocked_slots'), newBlock);
      setNewBlock({ date: '', timeSlot: 'ALL_DAY', artistId: 'all', reason: '' });
      triggerToast('Schedule blackout saved.');
    } catch (err) {
      console.error(err);
    }
  };

  // Upload artist portrait from a file
  const handlePortraitUpload = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const dataUrl = await fileToResizedDataUrl(file, 800, 1000, 0.82);
      setArtistForm((prev) => ({ ...prev, portrait: dataUrl }));
    } catch (err) {
      triggerToast(err.message || 'Could not upload that image.', 'error');
    }
  };

  // Add Artist
  const handleAddArtist = async (e) => {
    e.preventDefault();
    if (!artistForm.name) return;
    try {
      await addDoc(collection(db, ...basePublic, 'artists'), {
        ...artistForm,
        specialties: artistForm.specialties.split(',').map((s) => s.trim()).filter(Boolean),
        portrait: artistForm.portrait || 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=900&q=80',
        rating: 5.0,
        reviewCount: 1
      });
      setArtistForm({ name: '', role: '', experience: '8 Years', specialties: '', portrait: '', bio: '', instagram: '' });
      triggerToast('New resident artist added.');
    } catch (err) {
      console.error(err);
    }
  };

  // Add Service
  const handleAddService = async (e) => {
    e.preventDefault();
    if (!serviceForm.title) return;
    try {
      await addDoc(collection(db, ...basePublic, 'services'), {
        ...serviceForm,
        image: serviceForm.image || 'https://images.unsplash.com/photo-1598371839696-5c5bb00bdc28?auto=format&fit=crop&w=1000&q=80',
        idealStyles: [serviceForm.category, 'Custom Design']
      });
      setServiceForm({ title: '', category: 'Custom', priceGuide: 'From $350 / Session', duration: '3 – 6 Hours', image: '', description: '', placements: 'Forearm, Arm, Back', featured: true });
      triggerToast('Tattoo service published.');
    } catch (err) {
      console.error(err);
    }
  };

  // Add Portfolio Piece
  const handleAddPortfolio = async (e) => {
    e.preventDefault();
    if (!portfolioForm.title || !portfolioForm.image) return;
    const artistObj = artists.find((a) => a.id === portfolioForm.artistId) || artists[0];
    try {
      await addDoc(collection(db, ...basePublic, 'portfolio'), {
        ...portfolioForm,
        artistId: artistObj?.id || '',
        artistName: artistObj?.name || 'Resident Artist'
      });
      setPortfolioForm({ title: '', category: 'Realism', artistId: artists[0]?.id || '', placement: '', sessions: '', image: '', description: '' });
      triggerToast('Artwork added to live portfolio.');
    } catch (err) {
      console.error(err);
    }
  };

  // Add Testimonial
  const handleAddTestimonial = async (e) => {
    e.preventDefault();
    if (!testimonialForm.clientName || !testimonialForm.quote) return;
    try {
      await addDoc(collection(db, ...basePublic, 'testimonials'), {
        ...testimonialForm,
        verified: true,
        avatar: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=300&q=80'
      });
      setTestimonialForm({ clientName: '', service: '', artistName: artists[0]?.name || '', rating: 5, quote: '' });
      triggerToast('Client testimonial added.');
    } catch (err) {
      console.error(err);
    }
  };

  // Upload logo: resized + stored as a data URL inside the settings document
  const handleLogoUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      triggerToast('Please choose an image file (PNG, JPG, SVG or WebP).', 'error');
      return;
    }
    if (file.size > 3 * 1024 * 1024) {
      triggerToast('Logo must be under 3MB.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const maxW = 480;
        const maxH = 240;
        const naturalW = img.width || maxW;
        const naturalH = img.height || maxH;
        const ratio = Math.min(maxW / naturalW, maxH / naturalH, 1);
        const canvas = document.createElement('canvas');
        canvas.width = Math.max(1, Math.round(naturalW * ratio));
        canvas.height = Math.max(1, Math.round(naturalH * ratio));
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        let dataUrl = canvas.toDataURL('image/png');
        if (dataUrl.length > 700000) dataUrl = canvas.toDataURL('image/webp', 0.85);
        if (dataUrl.length > 900000) {
          triggerToast('Logo is too detailed. Please use a simpler or smaller image.', 'error');
          return;
        }
        setSettingsForm((prev) => ({ ...prev, logo: dataUrl }));
        triggerToast('Logo loaded. Click "Save All Studio Settings" to publish it.');
      };
      img.onerror = () => triggerToast('Could not read that image.', 'error');
      img.src = event.target.result;
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  // Save Studio Settings
  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      await setDoc(doc(db, ...basePublic, 'studio_settings', 'main'), settingsForm);
      triggerToast('Studio branding, contact, and SEO settings updated.');
    } catch (err) {
      console.error(err);
    }
  };

  const filteredBookings = statusFilter === 'All'
    ? bookings
    : bookings.filter((b) => b.status === statusFilter);

  return (
    <div className="py-12">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        {/* Top Admin Header */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-8 border-b border-white/10 mb-8">
          <div>
            <span className="text-xs uppercase tracking-[0.25em] text-[#C6A56B]">
              Studio Operations Control
            </span>
            <h1 className="font-display text-4xl sm:text-5xl text-[#F5F5F0]">
              {settings.studioName} — ADMIN DASHBOARD
            </h1>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigateTo('home')}
              className="border border-white/15 text-xs uppercase tracking-wider px-4 py-2.5 text-[#A3A3A3] hover:text-[#F5F5F0]"
            >
              View Live Site
            </button>
            <button
              onClick={() => setIsAdminAuthenticated(false)}
              className="bg-[#171717] border border-white/15 hover:border-red-400 text-xs uppercase tracking-wider px-4 py-2.5 text-[#F5F5F0] flex items-center gap-1.5"
            >
              <LogOut className="w-3.5 h-3.5 text-red-400" />
              <span>Sign Out</span>
            </button>
          </div>
        </div>

        {/* KPI Overview Strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-8">
          <div className="bg-[#171717] border border-white/10 p-5">
            <span className="text-xs uppercase tracking-wider text-[#A3A3A3]">Total Bookings</span>
            <p className="font-display text-4xl text-[#F5F5F0] mt-1">{bookings.length}</p>
          </div>
          <div className="bg-[#171717] border border-white/10 p-5">
            <span className="text-xs uppercase tracking-wider text-[#A3A3A3]">Pending Approval</span>
            <p className="font-display text-4xl text-[#C6A56B] mt-1">
              {bookings.filter((b) => b.status === 'Pending').length}
            </p>
          </div>
          <div className="bg-[#171717] border border-white/10 p-5">
            <span className="text-xs uppercase tracking-wider text-[#A3A3A3]">Client Inquiries</span>
            <p className="font-display text-4xl text-[#F5F5F0] mt-1">{inquiries.length}</p>
          </div>
          <div className="bg-[#171717] border border-white/10 p-5">
            <span className="text-xs uppercase tracking-wider text-[#A3A3A3]">Portfolio Pieces</span>
            <p className="font-display text-4xl text-[#F5F5F0] mt-1">{portfolio.length}</p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 mb-8 border-b border-white/10 pb-4">
          {[
            { id: 'bookings', label: `Bookings & Schedule (${bookings.length})` },
            { id: 'artists', label: `Artists (${artists.length})` },
            { id: 'services', label: `Services (${services.length})` },
            { id: 'portfolio', label: `Portfolio (${portfolio.length})` },
            { id: 'inquiries', label: `Inquiries & Reviews (${inquiries.length})` },
            { id: 'settings', label: 'Studio Settings & SEO' }
          ].map((tab) => (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-2.5 text-xs uppercase tracking-wider font-semibold transition-all ${
                activeTab === tab.id
                  ? 'bg-[#C6A56B] text-[#0A0A0A]'
                  : 'bg-[#171717] text-[#A3A3A3] hover:text-[#F5F5F0]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* TAB 1: BOOKINGS & SCHEDULE MANAGER */}
        {activeTab === 'bookings' && (
          <div className="space-y-10">
            {/* Status Filter */}
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex flex-wrap gap-2">
                {['All', 'Pending', 'Confirmed', 'Completed', 'Cancelled'].map((st) => (
                  <button
                    key={st}
                    onClick={() => setStatusFilter(st)}
                    className={`px-3.5 py-1.5 text-xs uppercase tracking-wider border ${
                      statusFilter === st
                        ? 'border-[#C6A56B] text-[#C6A56B] bg-[#C6A56B]/10'
                        : 'border-white/10 text-[#A3A3A3]'
                    }`}
                  >
                    {st}
                  </button>
                ))}
              </div>
            </div>

            {/* Bookings List */}
            {filteredBookings.length === 0 ? (
              <div className="bg-[#171717] border border-white/10 p-12 text-center text-sm text-[#A3A3A3]">
                No booking requests found in this view.
              </div>
            ) : (
              <div className="space-y-4">
                {filteredBookings.map((b) => (
                  <div
                    key={b.id}
                    className="bg-[#171717] border border-white/10 p-6 grid grid-cols-1 lg:grid-cols-12 gap-6 items-start"
                  >
                    <div className="lg:col-span-8 space-y-2">
                      <div className="flex flex-wrap items-center gap-3">
                        <span className="font-display text-2xl text-[#C6A56B]">
                          {b.referenceCode || 'INK-REQ'}
                        </span>
                        <span
                          className={`text-[11px] uppercase tracking-widest px-2.5 py-0.5 border ${
                            b.status === 'Confirmed'
                              ? 'border-emerald-500/50 text-emerald-400 bg-emerald-500/10'
                              : b.status === 'Cancelled'
                              ? 'border-red-500/50 text-red-400 bg-red-500/10'
                              : b.status === 'Completed'
                              ? 'border-blue-400/50 text-blue-300 bg-blue-500/10'
                              : 'border-[#C6A56B]/50 text-[#C6A56B] bg-[#C6A56B]/10'
                          }`}
                        >
                          {b.status}
                        </span>
                        <span className="text-xs text-[#A3A3A3]">
                          {b.date} @ <strong className="text-[#F5F5F0]">{b.timeSlot}</strong>
                        </span>
                      </div>

                      <h3 className="text-base font-semibold text-[#F5F5F0]">
                        {b.clientName} — {b.serviceTitle} ({b.artistName})
                      </h3>
                      <p className="text-xs text-[#A3A3A3]">
                        {b.clientEmail} • {b.clientPhone} • Placement: {b.placement} ({b.size}, {b.colorPreference})
                      </p>
                      <p className="text-sm text-[#F5F5F0]/85 bg-[#0A0A0A] p-3 border border-white/5">
                        Concept: {b.concept}
                      </p>
                      {b.referenceImage && (
                        <div className="pt-2">
                          <span className="text-[11px] text-[#A3A3A3] block mb-1">Client Reference Attachment:</span>
                          <img
                            src={b.referenceImage}
                            alt="Client reference"
                            className="h-20 w-20 object-cover border border-[#C6A56B]"
                          />
                        </div>
                      )}
                    </div>

                    <div className="lg:col-span-4 flex flex-wrap lg:flex-col gap-2">
                      <button
                        onClick={() => updateBookingStatus(b.id, 'Confirmed')}
                        className="bg-emerald-600/20 hover:bg-emerald-600/30 border border-emerald-500/50 text-emerald-300 text-xs uppercase tracking-wider py-2.5 px-4"
                      >
                        Approve / Confirm
                      </button>
                      <button
                        onClick={() => updateBookingStatus(b.id, 'Completed')}
                        className="bg-blue-600/20 hover:bg-blue-600/30 border border-blue-500/50 text-blue-300 text-xs uppercase tracking-wider py-2.5 px-4"
                      >
                        Mark Completed
                      </button>
                      <button
                        onClick={() => updateBookingStatus(b.id, 'Cancelled')}
                        className="bg-red-600/20 hover:bg-red-600/30 border border-red-500/50 text-red-300 text-xs uppercase tracking-wider py-2.5 px-4"
                      >
                        Reject / Cancel
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Schedule Blackout / Availability Manager */}
            <div className="bg-[#171717] border border-white/10 p-6 sm:p-8">
              <h3 className="font-display text-3xl text-[#F5F5F0] mb-4">
                MANAGE BLOCKED DATES & TIME SLOTS
              </h3>
              <form onSubmit={handleAddBlockedSlot} className="grid grid-cols-1 sm:grid-cols-4 gap-4 mb-6">
                <input
                  type="date"
                  required
                  value={newBlock.date}
                  onChange={(e) => setNewBlock({ ...newBlock, date: e.target.value })}
                  className="bg-[#0A0A0A] border border-white/15 px-3 py-3 text-sm text-[#F5F5F0]"
                />
                <select
                  value={newBlock.timeSlot}
                  onChange={(e) => setNewBlock({ ...newBlock, timeSlot: e.target.value })}
                  className="bg-[#0A0A0A] border border-white/15 px-3 py-3 text-sm text-[#F5F5F0]"
                >
                  <option value="ALL_DAY">Full Day Closed</option>
                  {TIME_SLOTS.map((ts) => (
                    <option key={ts} value={ts}>{ts}</option>
                  ))}
                </select>
                <select
                  value={newBlock.artistId}
                  onChange={(e) => setNewBlock({ ...newBlock, artistId: e.target.value })}
                  className="bg-[#0A0A0A] border border-white/15 px-3 py-3 text-sm text-[#F5F5F0]"
                >
                  <option value="all">All Artists</option>
                  {artists.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
                <button
                  type="submit"
                  className="bg-[#C6A56B] text-[#0A0A0A] font-bold text-xs uppercase tracking-wider py-3 px-4"
                >
                  Block Schedule
                </button>
              </form>

              {blockedSlots.length > 0 && (
                <div className="space-y-2">
                  {blockedSlots.map((blk) => (
                    <div key={blk.id} className="flex items-center justify-between bg-[#0A0A0A] px-4 py-2.5 border border-white/10 text-xs">
                      <span>
                        <strong>{blk.date}</strong> • {blk.timeSlot} • Artist: {blk.artistId}
                      </span>
                      <button
                        onClick={() => deleteDoc(doc(db, ...basePublic, 'blocked_slots', blk.id))}
                        className="text-red-400 hover:underline"
                      >
                        Remove Block
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* TAB 2: ARTISTS MANAGER */}
        {activeTab === 'artists' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <form onSubmit={handleAddArtist} className="lg:col-span-5 bg-[#171717] border border-white/10 p-6 space-y-4">
              <h3 className="font-display text-3xl text-[#F5F5F0]">ADD RESIDENT ARTIST</h3>
              <input
                type="text"
                required
                placeholder="Full Name"
                value={artistForm.name}
                onChange={(e) => setArtistForm({ ...artistForm, name: e.target.value })}
                className="w-full bg-[#0A0A0A] border border-white/15 px-3.5 py-3 text-sm text-[#F5F5F0]"
              />
              <input
                type="text"
                required
                placeholder="Title / Role (e.g., Fine Line Specialist)"
                value={artistForm.role}
                onChange={(e) => setArtistForm({ ...artistForm, role: e.target.value })}
                className="w-full bg-[#0A0A0A] border border-white/15 px-3.5 py-3 text-sm text-[#F5F5F0]"
              />
              <input
                type="text"
                placeholder="Experience (e.g., 8 Years)"
                value={artistForm.experience}
                onChange={(e) => setArtistForm({ ...artistForm, experience: e.target.value })}
                className="w-full bg-[#0A0A0A] border border-white/15 px-3.5 py-3 text-sm text-[#F5F5F0]"
              />
              <input
                type="text"
                placeholder="Specialties (comma-separated)"
                value={artistForm.specialties}
                onChange={(e) => setArtistForm({ ...artistForm, specialties: e.target.value })}
                className="w-full bg-[#0A0A0A] border border-white/15 px-3.5 py-3 text-sm text-[#F5F5F0]"
              />
              <div className="border border-white/15 bg-[#0A0A0A] p-3.5 flex items-center gap-4">
                <div className="w-16 h-16 bg-[#171717] border border-white/10 flex items-center justify-center overflow-hidden shrink-0">
                  {artistForm.portrait ? (
                    <img src={artistForm.portrait} alt="Portrait preview" className="w-full h-full object-cover" />
                  ) : (
                    <span className="text-[10px] text-[#A3A3A3] text-center px-1">No photo</span>
                  )}
                </div>
                <div className="flex flex-col gap-2 min-w-0">
                  <label className="cursor-pointer inline-block bg-[#171717] border border-white/20 hover:border-[#C6A56B] text-[#F5F5F0] text-xs uppercase tracking-widest px-4 py-2 text-center">
                    {artistForm.portrait ? 'Change Photo' : 'Upload Portrait Photo'}
                    <input type="file" accept="image/*" onChange={handlePortraitUpload} className="hidden" />
                  </label>
                  {artistForm.portrait && (
                    <button
                      type="button"
                      onClick={() => setArtistForm({ ...artistForm, portrait: '' })}
                      className="text-xs text-[#A3A3A3] hover:text-red-400 text-left"
                    >
                      Remove photo
                    </button>
                  )}
                </div>
              </div>
              <textarea
                rows={3}
                placeholder="Artist Biography..."
                value={artistForm.bio}
                onChange={(e) => setArtistForm({ ...artistForm, bio: e.target.value })}
                className="w-full bg-[#0A0A0A] border border-white/15 px-3.5 py-3 text-sm text-[#F5F5F0]"
              />
              <button type="submit" className="w-full bg-[#C6A56B] text-[#0A0A0A] font-bold text-xs uppercase tracking-widest py-3.5">
                Save Artist Profile
              </button>
            </form>

            <div className="lg:col-span-7 space-y-4">
              {artists.map((a) => (
                <div key={a.id} className="bg-[#171717] border border-white/10 p-5 flex items-center justify-between gap-4">
                  <div className="flex items-center gap-4">
                    <img src={a.portrait} alt={a.name} className="w-16 h-16 object-cover" />
                    <div>
                      <h4 className="font-display text-2xl text-[#F5F5F0]">{a.name}</h4>
                      <p className="text-xs text-[#C6A56B]">{a.role} • {a.experience}</p>
                    </div>
                  </div>
                  <button
                    onClick={() => deleteDoc(doc(db, ...basePublic, 'artists', a.id))}
                    className="p-2 text-red-400 hover:bg-red-500/10 border border-white/10"
                    title="Delete Artist"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 3: SERVICES MANAGER */}
        {activeTab === 'services' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <form onSubmit={handleAddService} className="lg:col-span-5 bg-[#171717] border border-white/10 p-6 space-y-4">
              <h3 className="font-display text-3xl text-[#F5F5F0]">ADD TATTOO SERVICE</h3>
              <input
                type="text"
                required
                placeholder="Service Title"
                value={serviceForm.title}
                onChange={(e) => setServiceForm({ ...serviceForm, title: e.target.value })}
                className="w-full bg-[#0A0A0A] border border-white/15 px-3.5 py-3 text-sm text-[#F5F5F0]"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="text"
                  placeholder="Price Guide (e.g. From $300)"
                  value={serviceForm.priceGuide}
                  onChange={(e) => setServiceForm({ ...serviceForm, priceGuide: e.target.value })}
                  className="bg-[#0A0A0A] border border-white/15 px-3.5 py-3 text-sm text-[#F5F5F0]"
                />
                <input
                  type="text"
                  placeholder="Duration (e.g. 2 - 4 Hours)"
                  value={serviceForm.duration}
                  onChange={(e) => setServiceForm({ ...serviceForm, duration: e.target.value })}
                  className="bg-[#0A0A0A] border border-white/15 px-3.5 py-3 text-sm text-[#F5F5F0]"
                />
              </div>
              <input
                type="text"
                placeholder="Image URL"
                value={serviceForm.image}
                onChange={(e) => setServiceForm({ ...serviceForm, image: e.target.value })}
                className="w-full bg-[#0A0A0A] border border-white/15 px-3.5 py-3 text-sm text-[#F5F5F0]"
              />
              <textarea
                rows={3}
                placeholder="Service Description..."
                value={serviceForm.description}
                onChange={(e) => setServiceForm({ ...serviceForm, description: e.target.value })}
                className="w-full bg-[#0A0A0A] border border-white/15 px-3.5 py-3 text-sm text-[#F5F5F0]"
              />
              <button type="submit" className="w-full bg-[#C6A56B] text-[#0A0A0A] font-bold text-xs uppercase tracking-widest py-3.5">
                Publish Service
              </button>
            </form>

            <div className="lg:col-span-7 space-y-3">
              {services.map((s) => (
                <div key={s.id} className="bg-[#171717] border border-white/10 p-4 flex items-center justify-between gap-4">
                  <div>
                    <h4 className="font-display text-2xl text-[#F5F5F0]">{s.title}</h4>
                    <p className="text-xs text-[#C6A56B]">{s.priceGuide} • {s.duration}</p>
                  </div>
                  <button
                    onClick={() => deleteDoc(doc(db, ...basePublic, 'services', s.id))}
                    className="p-2 text-red-400 hover:bg-red-500/10 border border-white/10"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 4: PORTFOLIO MANAGER */}
        {activeTab === 'portfolio' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <form onSubmit={handleAddPortfolio} className="lg:col-span-5 bg-[#171717] border border-white/10 p-6 space-y-4">
              <h3 className="font-display text-3xl text-[#F5F5F0]">UPLOAD PORTFOLIO PIECE</h3>
              <input
                type="text"
                required
                placeholder="Artwork Title"
                value={portfolioForm.title}
                onChange={(e) => setPortfolioForm({ ...portfolioForm, title: e.target.value })}
                className="w-full bg-[#0A0A0A] border border-white/15 px-3.5 py-3 text-sm text-[#F5F5F0]"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={portfolioForm.category}
                  onChange={(e) => setPortfolioForm({ ...portfolioForm, category: e.target.value })}
                  className="bg-[#0A0A0A] border border-white/15 px-3 py-3 text-sm text-[#F5F5F0]"
                >
                  {['Black & Grey', 'Realism', 'Fine Line', 'Traditional', 'Japanese', 'Geometric', 'Cover-Ups', 'Full-Color'].map((c) => (
                    <option key={c}>{c}</option>
                  ))}
                </select>
                <select
                  value={portfolioForm.artistId}
                  onChange={(e) => setPortfolioForm({ ...portfolioForm, artistId: e.target.value })}
                  className="bg-[#0A0A0A] border border-white/15 px-3 py-3 text-sm text-[#F5F5F0]"
                >
                  {artists.map((a) => (
                    <option key={a.id} value={a.id}>{a.name}</option>
                  ))}
                </select>
              </div>
              <input
                type="text"
                required
                placeholder="High-Resolution Image URL"
                value={portfolioForm.image}
                onChange={(e) => setPortfolioForm({ ...portfolioForm, image: e.target.value })}
                className="w-full bg-[#0A0A0A] border border-white/15 px-3.5 py-3 text-sm text-[#F5F5F0]"
              />
              <input
                type="text"
                placeholder="Placement & Session Info"
                value={portfolioForm.placement}
                onChange={(e) => setPortfolioForm({ ...portfolioForm, placement: e.target.value })}
                className="w-full bg-[#0A0A0A] border border-white/15 px-3.5 py-3 text-sm text-[#F5F5F0]"
              />
              <button type="submit" className="w-full bg-[#C6A56B] text-[#0A0A0A] font-bold text-xs uppercase tracking-widest py-3.5">
                Add to Portfolio
              </button>
            </form>

            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {portfolio.map((p) => (
                <div key={p.id} className="bg-[#171717] border border-white/10 overflow-hidden flex flex-col justify-between">
                  <img src={p.image} alt={p.title} className="h-44 w-full object-cover" />
                  <div className="p-4 flex items-center justify-between">
                    <div>
                      <span className="text-[10px] uppercase tracking-widest text-[#C6A56B]">{p.category}</span>
                      <h4 className="font-display text-xl text-[#F5F5F0]">{p.title}</h4>
                    </div>
                    <button
                      onClick={() => deleteDoc(doc(db, ...basePublic, 'portfolio', p.id))}
                      className="p-2 text-red-400 hover:bg-red-500/10 border border-white/10"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TAB 5: INQUIRIES & TESTIMONIALS */}
        {activeTab === 'inquiries' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <div className="lg:col-span-7 space-y-4">
              <h3 className="font-display text-3xl text-[#F5F5F0]">CUSTOMER CONTACT INQUIRIES</h3>
              {inquiries.length === 0 ? (
                <p className="text-sm text-[#A3A3A3]">No contact form submissions yet.</p>
              ) : (
                inquiries.map((inq) => (
                  <div key={inq.id} className="bg-[#171717] border border-white/10 p-5 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs uppercase tracking-widest text-[#C6A56B]">{inq.subject}</span>
                      <button
                        onClick={() => deleteDoc(doc(db, ...basePublic, 'inquiries', inq.id))}
                        className="text-xs text-red-400 hover:underline"
                      >
                        Delete
                      </button>
                    </div>
                    <h4 className="text-sm font-bold text-[#F5F5F0]">{inq.fullName} ({inq.email})</h4>
                    <p className="text-sm text-[#A3A3A3]">{inq.message}</p>
                  </div>
                ))
              )}
            </div>

            <div className="lg:col-span-5 space-y-6">
              <form onSubmit={handleAddTestimonial} className="bg-[#171717] border border-white/10 p-6 space-y-4">
                <h3 className="font-display text-3xl text-[#F5F5F0]">ADD VERIFIED TESTIMONIAL</h3>
                <input
                  type="text"
                  required
                  placeholder="Client Name"
                  value={testimonialForm.clientName}
                  onChange={(e) => setTestimonialForm({ ...testimonialForm, clientName: e.target.value })}
                  className="w-full bg-[#0A0A0A] border border-white/15 px-3.5 py-3 text-sm text-[#F5F5F0]"
                />
                <input
                  type="text"
                  placeholder="Service Received"
                  value={testimonialForm.service}
                  onChange={(e) => setTestimonialForm({ ...testimonialForm, service: e.target.value })}
                  className="w-full bg-[#0A0A0A] border border-white/15 px-3.5 py-3 text-sm text-[#F5F5F0]"
                />
                <textarea
                  rows={3}
                  required
                  placeholder="Client Review Quote..."
                  value={testimonialForm.quote}
                  onChange={(e) => setTestimonialForm({ ...testimonialForm, quote: e.target.value })}
                  className="w-full bg-[#0A0A0A] border border-white/15 px-3.5 py-3 text-sm text-[#F5F5F0]"
                />
                <button type="submit" className="w-full bg-[#C6A56B] text-[#0A0A0A] font-bold text-xs uppercase tracking-widest py-3.5">
                  Publish Review
                </button>
              </form>

              <div className="space-y-3">
                {testimonials.map((t) => (
                  <div key={t.id} className="bg-[#171717] border border-white/10 p-4 flex items-start justify-between gap-3">
                    <div>
                      <h5 className="text-sm font-semibold text-[#F5F5F0]">{t.clientName}</h5>
                      <p className="text-xs text-[#A3A3A3] line-clamp-2">"{t.quote}"</p>
                    </div>
                    <button
                      onClick={() => deleteDoc(doc(db, ...basePublic, 'testimonials', t.id))}
                      className="text-red-400"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* TAB 6: STUDIO SETTINGS & SEO */}
        {activeTab === 'settings' && (
          <form onSubmit={handleSaveSettings} className="bg-[#171717] border border-white/10 p-6 sm:p-10 space-y-6 max-w-4xl">
            <h3 className="font-display text-3xl text-[#F5F5F0]">STUDIO IDENTITY, CONTACT & LOCAL SEO</h3>
            <div className="border border-white/10 bg-[#0A0A0A] p-5 space-y-4">
              <label className="block text-xs uppercase tracking-wider text-[#A3A3A3]">Studio Logo</label>
              <div className="flex flex-wrap items-center gap-5">
                <div className="h-20 min-w-[120px] px-4 border border-white/15 bg-[#171717] flex items-center justify-center">
                  {settingsForm.logo ? (
                    <img src={settingsForm.logo} alt="Logo preview" className="max-h-16 w-auto object-contain" />
                  ) : (
                    <span className="text-xs text-[#A3A3A3]">No logo (default “A” mark)</span>
                  )}
                </div>
                <div className="flex flex-wrap gap-3">
                  <label className="cursor-pointer bg-[#C6A56B] hover:bg-[#d6b77e] text-[#0A0A0A] font-bold text-xs uppercase tracking-widest px-5 py-3">
                    Upload Logo
                    <input type="file" accept="image/*" onChange={handleLogoUpload} className="hidden" />
                  </label>
                  {settingsForm.logo && (
                    <button
                      type="button"
                      onClick={() => setSettingsForm({ ...settingsForm, logo: '' })}
                      className="border border-white/20 text-[#F5F5F0] hover:border-red-400 hover:text-red-400 text-xs uppercase tracking-widest px-5 py-3"
                    >
                      Remove
                    </button>
                  )}
                </div>
              </div>
              <label className="flex items-center gap-3 text-sm text-[#A3A3A3] cursor-pointer">
                <input
                  type="checkbox"
                  checked={settingsForm.showBrandText !== false}
                  onChange={(e) => setSettingsForm({ ...settingsForm, showBrandText: e.target.checked })}
                />
                Show studio name text beside the logo
              </label>
              <p className="text-xs text-[#A3A3A3]">
                PNG with transparent background or SVG works best on the dark theme. Click “Save All Studio Settings” below to publish.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
              <div>
                <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">Studio Brand Name</label>
                <input
                  type="text"
                  value={settingsForm.studioName}
                  onChange={(e) => setSettingsForm({ ...settingsForm, studioName: e.target.value })}
                  className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3 text-sm text-[#F5F5F0]"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">Hero Headline</label>
                <input
                  type="text"
                  value={settingsForm.tagline}
                  onChange={(e) => setSettingsForm({ ...settingsForm, tagline: e.target.value })}
                  className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3 text-sm text-[#F5F5F0]"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">Studio Address</label>
                <input
                  type="text"
                  value={settingsForm.address}
                  onChange={(e) => setSettingsForm({ ...settingsForm, address: e.target.value })}
                  className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3 text-sm text-[#F5F5F0]"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">Phone Number</label>
                <input
                  type="text"
                  value={settingsForm.phone}
                  onChange={(e) => setSettingsForm({ ...settingsForm, phone: e.target.value })}
                  className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3 text-sm text-[#F5F5F0]"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">Concierge Email</label>
                <input
                  type="email"
                  value={settingsForm.email}
                  onChange={(e) => setSettingsForm({ ...settingsForm, email: e.target.value })}
                  className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3 text-sm text-[#F5F5F0]"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">Operating Hours</label>
                <input
                  type="text"
                  value={settingsForm.hours}
                  onChange={(e) => setSettingsForm({ ...settingsForm, hours: e.target.value })}
                  className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3 text-sm text-[#F5F5F0]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">SEO Meta Title</label>
                <input
                  type="text"
                  value={settingsForm.seoTitle}
                  onChange={(e) => setSettingsForm({ ...settingsForm, seoTitle: e.target.value })}
                  className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3 text-sm text-[#F5F5F0]"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">Brand Subtitle (under logo name)</label>
                <input
                  type="text"
                  value={settingsForm.brandSubtitle || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, brandSubtitle: e.target.value })}
                  className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3 text-sm text-[#F5F5F0]"
                />
              </div>
              <div>
                <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">Short Location (e.g., Olongapo City, Zambales)</label>
                <input
                  type="text"
                  value={settingsForm.shortLocation || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, shortLocation: e.target.value })}
                  className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3 text-sm text-[#F5F5F0]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">Trust Statement (shown under hero)</label>
                <input
                  type="text"
                  value={settingsForm.trustStatement || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, trustStatement: e.target.value })}
                  className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3 text-sm text-[#F5F5F0]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">Sub-Tagline (hero description)</label>
                <textarea
                  rows={3}
                  value={settingsForm.subTagline || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, subTagline: e.target.value })}
                  className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3 text-sm text-[#F5F5F0]"
                ></textarea>
              </div>
              <div className="">
                <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">WhatsApp Number (digits only, with country code)</label>
                <input
                  type="text"
                  value={settingsForm.whatsapp || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, whatsapp: e.target.value })}
                  className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3 text-sm text-[#F5F5F0]"
                />
              </div>
              <div className="">
                <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">Instagram Handle</label>
                <input
                  type="text"
                  value={settingsForm.instagram || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, instagram: e.target.value })}
                  className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3 text-sm text-[#F5F5F0]"
                />
              </div>
              <div className="">
                <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">Facebook Page</label>
                <input
                  type="text"
                  value={settingsForm.facebook || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, facebook: e.target.value })}
                  className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3 text-sm text-[#F5F5F0]"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="block text-xs uppercase tracking-wider text-[#A3A3A3] mb-2">SEO Meta Description</label>
                <textarea
                  rows={3}
                  value={settingsForm.seoDescription || ''}
                  onChange={(e) => setSettingsForm({ ...settingsForm, seoDescription: e.target.value })}
                  className="w-full bg-[#0A0A0A] border border-white/15 px-4 py-3 text-sm text-[#F5F5F0]"
                ></textarea>
              </div>
            </div>
            <button type="submit" className="bg-[#C6A56B] hover:bg-[#d6b77e] text-[#0A0A0A] font-bold text-xs uppercase tracking-[0.2em] px-8 py-4">
              Save All Studio Settings
            </button>
          </form>
        )}
      </div>
    </div>
  );
}