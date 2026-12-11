export const DEFAULT_SETTINGS = {
<<<<<<< Updated upstream
  studioName: 'GOODFELLAS TATTOO STUDIO',
=======
  studioName: 'GoodFellas Tattoo Studio',
  logo: '',
  showBrandText: true,
>>>>>>> Stashed changes
  tagline: 'ART THAT LIVES WITH YOU.',
  subTagline: 'Custom tattoos. Exceptional artistry. Personal stories turned into timeless ink.',
  address: '418 Mercer Street, Suite 3B, SoHo, New York, NY 10013',
  phone: '+1 (212) 555-0194',
  whatsapp: '12125550194',
  email: 'concierge@goodfellastattoo.com',
  hours: 'Tue – Sun: 11:00 AM – 8:00 PM | Mon: Private Appointments Only',
  instagram: '@goodfellastattoo.nyc',
  facebook: 'GoodFellasTattooStudioNYC',
  trustStatement: 'PH Dept. of Health Certified • Single-Use Medical Grade Needles • Private Suites',
  seoTitle: 'GoodFellas Tattoo Studio | Luxury Custom Tattoo Studio in SoHo, NYC',
  seoDescription: 'Premier luxury tattoo studio specializing in custom black & grey realism, fine line, Japanese Irezumi, and bespoke geometric tattoos.'
};

export const DEFAULT_ARTISTS = [
  {
    id: 'artist-julian',
    name: 'Julian Vance',
    role: 'Founder & Realism Director',
    experience: '14 Years',
    specialties: ['Black & Grey Realism', 'Micro-Portraits', 'Dark Surrealism'],
    signatureStyles: ['Photorealistic Shading', 'Classical Sculpture', 'Chiaroscuro'],
    instagram: '@julianvance.ink',
    portrait: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=900&q=80',
    bio: 'Trained in classical oil painting in Florence before dedicating fourteen years to skin artistry, Julian translates dramatic chiaroscuro lighting and sculptural depth into museum-grade black and grey realism.',
    rating: 5.0,
    reviewCount: 142
  },
  {
    id: 'artist-sora',
    name: 'Sora Takahashi',
    role: 'Master of Japanese Irezumi',
    experience: '11 Years',
    specialties: ['Japanese Traditional', 'Full-Color', 'Cover-Up Tattoos'],
    signatureStyles: ['Neo-Irezumi', 'Dynamic Flow', 'Mythological Storytelling'],
    instagram: '@sora.irezumi',
    portrait: 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=900&q=80',
    bio: 'Apprenticed in Osaka for six years, Sora crafts sweeping sleeves, backpieces, and bold narrative compositions honoring centuries-old Japanese visual traditions with contemporary anatomical flow.',
    rating: 4.9,
    reviewCount: 118
  },
  {
    id: 'artist-elena',
    name: 'Elena Rostova',
    role: 'Fine Line & Botanical Specialist',
    experience: '8 Years',
    specialties: ['Fine Line Tattoos', 'Small & Minimalist', 'Lettering & Script'],
    signatureStyles: ['Single-Needle Precision', 'Delicate Florals', 'Architectural Linework'],
    instagram: '@elena.fineline',
    portrait: 'https://images.unsplash.com/photo-1544005313-94ddf0286df2?auto=format&fit=crop&w=900&q=80',
    bio: 'Renowned for whisper-thin single-needle precision and organic botanical studies, Elena designs timeless, understated pieces engineered to age gracefully on the skin.',
    rating: 5.0,
    reviewCount: 164
  },
  {
    id: 'artist-marcus',
    name: 'Marcus Thorne',
    role: 'Blackwork & Sacred Geometry',
    experience: '10 Years',
    specialties: ['Blackwork & Geometric', 'Traditional Tattoos', 'Cover-Up Tattoos'],
    signatureStyles: ['Dotwork Stippling', 'Ornamental Symmetry', 'Heavy Contrast'],
    instagram: '@marcusthorne.black',
    portrait: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=900&q=80',
    bio: 'Blending mathematical precision with bold negative space, Marcus constructs architectural blackwork and ornamental dotwork tailored to each client’s musculature and movement.',
    rating: 4.9,
    reviewCount: 97
  }
];

export const DEFAULT_SERVICES = [
  {
    id: 'srv-custom',
    title: 'Custom Tattoo Design',
    category: 'Bespoke',
    featured: true,
    duration: '3 – 8 Hours',
    priceGuide: 'From $350 / Session',
    image: 'https://images.unsplash.com/photo-1598371839696-5c5bb00bdc28?auto=format&fit=crop&w=1000&q=80',
    description: 'One-of-one original artwork developed from your personal narrative, symbolic references, and anatomical contours through dedicated 1-on-1 artist collaboration.',
    idealStyles: ['Conceptual', 'Mixed Media', 'Storytelling'],
    placements: 'Forearm, Upper Arm, Back, Ribcage, Thigh'
  },
  {
    id: 'srv-realism',
    title: 'Black & Grey Realism',
    category: 'Realism',
    featured: true,
    duration: '4 – 8 Hours',
    priceGuide: 'From $450 / Session',
    image: 'https://images.unsplash.com/photo-1611501275019-9b5cda994e8d?auto=format&fit=crop&w=1000&q=80',
    description: 'High-contrast photorealistic portraiture, classical statues, wildlife, and surrealist imagery executed with velvety smooth tonal transitions.',
    idealStyles: ['Portraits', 'Mythology', 'Sculptural'],
    placements: 'Full Sleeve, Half Sleeve, Chest, Calf'
  },
  {
    id: 'srv-fineline',
    title: 'Fine Line Tattoos',
    category: 'Fine Line',
    featured: true,
    duration: '1.5 – 4 Hours',
    priceGuide: 'From $250 / Session',
    image: 'https://images.unsplash.com/photo-1562962230-16e4623d36e6?auto=format&fit=crop&w=1000&q=80',
    description: 'Ultra-delicate single-needle and tight-liner compositions emphasizing clean silhouettes, botanical elegance, and subtle micro-detailing.',
    idealStyles: ['Botanical', 'Micro-Realism', 'Editorial Linework'],
    placements: 'Inner Forearm, Sternum, Collarbone, Ankle, Spine'
  },
  {
    id: 'srv-japanese',
    title: 'Japanese Traditional',
    category: 'Japanese',
    featured: true,
    duration: '4 – 8 Hours',
    priceGuide: 'From $450 / Session',
    image: 'https://images.unsplash.com/photo-1590246814883-57c511e76523?auto=format&fit=crop&w=1000&q=80',
    description: 'Authentic Irezumi-inspired dragons, koi, peonies, and wind-bar compositions designed to harmonize seamlessly with the body’s natural movement.',
    idealStyles: ['Irezumi', 'Neo-Japanese', 'Large Scale'],
    placements: 'Full Sleeve, Backpiece, Munewari Chest, Leg Sleeve'
  },
  {
    id: 'srv-geometric',
    title: 'Blackwork & Geometric',
    category: 'Geometric',
    featured: true,
    duration: '3 – 7 Hours',
    priceGuide: 'From $350 / Session',
    image: 'https://images.unsplash.com/photo-1568515045052-f9a854d70bfd?auto=format&fit=crop&w=1000&q=80',
    description: 'Sacred geometry, precision mandalas, architectural symmetry, and intricate dotwork stippling engineered with razor-sharp alignment.',
    idealStyles: ['Sacred Geometry', 'Ornamental', 'Dotwork'],
    placements: 'Elbow, Shoulder Cap, Forearm, Sternum, Back'
  },
  {
    id: 'srv-coverup',
    title: 'Cover-Up & Rework Tattoos',
    category: 'Cover-Ups',
    featured: true,
    duration: '4 – 8 Hours',
    priceGuide: 'From $400 / Session',
    image: 'https://images.unsplash.com/photo-1542727365-19732a80dcfd?auto=format&fit=crop&w=1000&q=80',
    description: 'Strategic redesigns and pigment-layering mastery that transform faded, unwanted, or older tattoos into cohesive luxury artwork.',
    idealStyles: ['Organic Flow', 'Heavy Blackwork', 'Japanese / Realism'],
    placements: 'Any Existing Tattoo Location'
  },
  {
    id: 'srv-bg',
    title: 'Black & Grey Tattoos',
    category: 'Black & Grey',
    featured: false,
    duration: '3 – 6 Hours',
    priceGuide: 'From $320 / Session',
    image: 'https://images.unsplash.com/photo-1571805529673-0f56b922b359?auto=format&fit=crop&w=1000&q=80',
    description: 'Timeless monochrome compositions utilizing custom diluted grey-wash palettes for enduring depth, contrast, and longevity.',
    idealStyles: ['Illustrative', 'Neo-Noir', 'Chicano & Classical'],
    placements: 'Upper Arm, Forearm, Thigh, Back'
  },
  {
    id: 'srv-traditional',
    title: 'Traditional Tattoos',
    category: 'Traditional',
    featured: false,
    duration: '2 – 5 Hours',
    priceGuide: 'From $280 / Session',
    image: 'https://images.unsplash.com/photo-1550537687-c91072c4792d?auto=format&fit=crop&w=1000&q=80',
    description: 'Bold line weights, iconic heritage motifs, and saturated archival pigments built on the golden rule: bold will hold.',
    idealStyles: ['American Traditional', 'Neo-Traditional', 'Bold Color'],
    placements: 'Arms, Legs, Chest, Hands'
  },
  {
    id: 'srv-lettering',
    title: 'Lettering & Script Tattoos',
    category: 'Fine Line',
    featured: false,
    duration: '1 – 3 Hours',
    priceGuide: 'From $200 / Session',
    image: 'https://images.unsplash.com/photo-1605647540924-852290f6b0d5?auto=format&fit=crop&w=1000&q=80',
    description: 'Hand-drawn calligraphy, custom serif typography, gothic blackletter, and meaningful dates crafted with surgical kerning and flow.',
    idealStyles: ['Calligraphy', 'Chicano Script', 'Editorial Serif'],
    placements: 'Ribs, Inner Bicep, Collarbone, Forearm, Neck'
  },
  {
    id: 'srv-minimal',
    title: 'Small & Minimalist Tattoos',
    category: 'Fine Line',
    featured: false,
    duration: '1 – 2 Hours',
    priceGuide: 'From $180 / Session',
    image: 'https://images.unsplash.com/photo-1598371839696-5c5bb00bdc28?auto=format&fit=crop&w=1000&q=80',
    description: 'Refined micro-emblems, personal talismans, and minimalist geometry delivered with the same sterile luxury ritual as large-scale works.',
    idealStyles: ['Minimalist', 'Micro-Symbol', 'Single Needle'],
    placements: 'Wrist, Behind Ear, Ankle, Finger, Shoulder'
  }
];

export const DEFAULT_PORTFOLIO = [
  {
    id: 'port-1',
    title: 'Chronos & Apollo Marble Study',
    category: 'Realism',
    artistId: 'artist-julian',
    artistName: 'Julian Vance',
    placement: 'Full Outer Forearm',
    sessions: '2 Sessions (11 Hours)',
    image: 'https://images.unsplash.com/photo-1611501275019-9b5cda994e8d?auto=format&fit=crop&w=1000&q=80',
    description: 'Custom black & grey realism inspired by neoclassical sculpture with subtle gold-leaf framing accents.'
  },
  {
    id: 'port-2',
    title: 'Ryujin Rising Sleeve',
    category: 'Japanese',
    artistId: 'artist-sora',
    artistName: 'Sora Takahashi',
    placement: 'Full Left Arm & Chest Panel',
    sessions: '4 Sessions (22 Hours)',
    image: 'https://images.unsplash.com/photo-1590246814883-57c511e76523?auto=format&fit=crop&w=1000&q=80',
    description: 'Traditional Japanese dragon amidst turbulent waves and maple leaves, executed with custom-mixed sumi ink.'
  },
  {
    id: 'port-3',
    title: 'Wild Peony & Serpentine Linework',
    category: 'Fine Line',
    artistId: 'artist-elena',
    artistName: 'Elena Rostova',
    placement: 'Upper Ribcage & Sternum',
    sessions: '1 Session (3.5 Hours)',
    image: 'https://images.unsplash.com/photo-1562962230-16e4623d36e6?auto=format&fit=crop&w=1000&q=80',
    description: 'Single-needle botanical study balancing delicate shading with negative space.'
  },
  {
    id: 'port-4',
    title: 'Metatron Obsidian Mandala',
    category: 'Geometric',
    artistId: 'artist-marcus',
    artistName: 'Marcus Thorne',
    placement: 'Upper Back & Shoulders',
    sessions: '3 Sessions (16 Hours)',
    image: 'https://images.unsplash.com/photo-1568515045052-f9a854d70bfd?auto=format&fit=crop&w=1000&q=80',
    description: 'Precision stippled sacred geometry engineered around shoulder blade articulation.'
  },
  {
    id: 'port-5',
    title: 'Nocturne Raven & Rose',
    category: 'Black & Grey',
    artistId: 'artist-julian',
    artistName: 'Julian Vance',
    placement: 'Upper Arm',
    sessions: '1 Session (6 Hours)',
    image: 'https://images.unsplash.com/photo-1571805529673-0f56b922b359?auto=format&fit=crop&w=1000&q=80',
    description: 'Dramatic dark-wash feathers contrasting against soft botanical highlights.'
  },
  {
    id: 'port-6',
    title: 'Phoenix Rebirth Cover-Up',
    category: 'Cover-Ups',
    artistId: 'artist-sora',
    artistName: 'Sora Takahashi',
    placement: 'Right Shoulder Blade',
    sessions: '2 Sessions (10 Hours)',
    image: 'https://images.unsplash.com/photo-1542727365-19732a80dcfd?auto=format&fit=crop&w=1000&q=80',
    description: 'Complete transformation covering a 12-year-old faded tribal piece using layered plumage and embers.'
  },
  {
    id: 'port-7',
    title: 'Golden Dagger & Sovereign Heart',
    category: 'Traditional',
    artistId: 'artist-marcus',
    artistName: 'Marcus Thorne',
    placement: 'Outer Calf',
    sessions: '1 Session (3 Hours)',
    image: 'https://images.unsplash.com/photo-1550537687-c91072c4792d?auto=format&fit=crop&w=1000&q=80',
    description: 'Neo-traditional heritage motif with bold black outlines and warm ochre-gold highlights.'
  },
  {
    id: 'port-8',
    title: 'Koi & Lotus Full-Color Study',
    category: 'Full-Color',
    artistId: 'artist-sora',
    artistName: 'Sora Takahashi',
    placement: 'Thigh',
    sessions: '2 Sessions (9 Hours)',
    image: 'https://images.unsplash.com/photo-1598371839696-5c5bb00bdc28?auto=format&fit=crop&w=1000&q=80',
    description: 'Vibrant crimson and gold nishikigoi swimming upstream through charcoal water bars.'
  }
];

export const DEFAULT_TESTIMONIALS = [
  {
    id: 'test-1',
    clientName: 'Damien Mercer',
    service: 'Black & Grey Realism Sleeve',
    artistName: 'Julian Vance',
    rating: 5,
    quote: 'Walking into Aurelia Ink feels like entering a private contemporary art gallery in Milan, not an intimidating street shop. Julian spent an hour refining the stencil to fit my anatomy perfectly. Hands down the finest studio in New York.',
    avatar: 'https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?auto=format&fit=crop&w=300&q=80',
    verified: true
  },
  {
    id: 'test-2',
    clientName: 'Camille Laurent',
    service: 'Fine Line Botanical Piece',
    artistName: 'Elena Rostova',
    rating: 5,
    quote: 'As someone getting their first tattoo, I was nervous about pain and permanence. Elena’s calm energy, spotless private suite, and whisper-fine linework exceeded every expectation. It healed flawlessly.',
    avatar: 'https://images.unsplash.com/photo-1531746020798-e6953c6e8e04?auto=format&fit=crop&w=300&q=80',
    verified: true
  },
  {
    id: 'test-3',
    clientName: 'Kenji Watanabe',
    service: 'Cover-Up Japanese Half Sleeve',
    artistName: 'Sora Takahashi',
    rating: 5,
    quote: 'Three other studios told me my old tattoo couldn’t be covered without laser removal. Sora engineered a dragon and wave composition that completely erased the past. Truly master-level artistry.',
    avatar: 'https://images.unsplash.com/photo-1519085360753-af0119f7cbe7?auto=format&fit=crop&w=300&q=80',
    verified: true
  }
];

export const FAQS = [
  {
    q: 'How do I prepare for my tattoo appointment?',
    a: 'Ensure you get a full night of rest, eat a substantial meal 1–2 hours prior to your session, stay well-hydrated, and avoid alcohol or blood-thinning medications for 24 hours before your appointment. Wear loose, dark clothing that allows easy access to the placement area.'
  },
  {
    q: 'Do you offer free consultations before booking a full session?',
    a: 'Yes. Every custom piece begins with either a complimentary 15-minute virtual concept review or an in-studio consultation where we discuss placement, sizing, skin tone considerations, and budget before finalizing your design.'
  },
  {
    q: 'How does pricing and deposit work?',
    a: 'Minimum studio session starts at $180 for small minimalist works, while custom and large-scale pieces are priced either by piece or day-rate ($1,200–$1,800). A non-refundable drawing & booking deposit is applied directly toward the final cost of your tattoo.'
  },
  {
    q: 'What hygiene and sterilization standards do you follow?',
    a: 'Aurelia Ink operates above hospital-grade standards. Every needle cartridge, ink cap, barrier film, and grip wrap is 100% single-use, individually sterilized, and opened in front of you. All workstations undergo medical-grade EPA-registered disinfection between every client.'
  },
  {
    q: 'Can you cover up an old or faded tattoo?',
    a: 'Absolutely. Our specialists excel in strategic cover-ups and reworks. Upload a clear, well-lit photo of your existing tattoo in Step 3 of our booking flow so your artist can evaluate pigment density and design options.'
  }
];

export const TIME_SLOTS = [
  '11:00 AM',
  '01:30 PM',
  '04:00 PM',
  '06:30 PM'
];

export const BODY_PLACEMENTS = [
  'Forearm (Inner / Outer)',
  'Upper Arm / Shoulder',
  'Full Sleeve',
  'Chest / Sternum',
  'Full Back / Shoulder Blade',
  'Ribcage / Side',
  'Thigh / Leg',
  'Calf / Ankle',
  'Neck / Behind Ear',
  'Hand / Wrist'
];
