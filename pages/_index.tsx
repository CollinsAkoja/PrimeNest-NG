import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  Compass,
  Gem,
  Headset,
  Home,
  Landmark,
  Lock,
  MapPin,
  ReceiptText,
  Search,
  ShieldCheck,
  Star,
  Store,
  Trees,
  UserCheck,
  BedDouble,
  Hotel,
  PartyPopper,
} from "lucide-react";
import { Button } from "../components/Button";
import { Input } from "../components/Input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../components/Select";
import { PropertyCard, PropertySummary } from "../components/PropertyCard";
import { CountUp } from "../components/CountUp";
import { useFeaturedProperties } from "../helpers/useFeaturedProperties";
import { useScrollReveal } from "../helpers/useScrollReveal";
import styles from "./_index.module.css";

const IMG = {
  hero: "/_cdn/static/6d26744d-7a4c-4332-a82a-c595cb44df5d.png",
  duplex: "/_cdn/static/e46ea95c-cbfe-4b78-aeb5-9d37acdbffcd.png",
  apartment: "/_cdn/static/17eaa0cc-a01b-4349-8436-bcc9d210d609.png",
  bungalow: "/_cdn/static/0df0f5ff-17c5-4d10-89c9-27db05887abf.png",
};

// Sample data for the first scaffold; replaced by real database rows next.
const sampleData: PropertySummary[] = [
  {
    id: "1",
    slug: "5-bedroom-duplex-maitama-abuja",
    title: "5-Bedroom Detached Duplex with BQ",
    location: "Maitama, Abuja",
    price: 450_000_000,
    listingType: "buy",
    bedrooms: 5,
    bathrooms: 6,
    sizeSqm: 620,
    verified: true,
    images: [IMG.duplex, IMG.hero, IMG.bungalow],
  },
  {
    id: "2",
    slug: "3-bedroom-apartment-victoria-island-lagos",
    title: "Serviced 3-Bedroom Waterfront Apartment",
    location: "Victoria Island, Lagos",
    price: 18_000_000,
    listingType: "rent",
    bedrooms: 3,
    bathrooms: 3,
    sizeSqm: 210,
    verified: true,
    images: [IMG.apartment, IMG.hero],
  },
  {
    id: "3",
    slug: "4-bedroom-bungalow-gra-port-harcourt",
    title: "4-Bedroom Bungalow in Prime GRA",
    location: "Old GRA, Port Harcourt",
    price: 180_000_000,
    listingType: "buy",
    bedrooms: 4,
    bathrooms: 4,
    sizeSqm: 480,
    verified: true,
    images: [IMG.bungalow, IMG.duplex],
  },
  {
    id: "4",
    slug: "luxury-2-bedroom-shortlet-lekki-lagos",
    title: "Luxury 2-Bedroom Shortlet with Pool",
    location: "Lekki Phase 1, Lagos",
    price: 95_000,
    listingType: "shortlet",
    bedrooms: 2,
    bathrooms: 2,
    sizeSqm: 140,
    verified: true,
    images: [IMG.apartment, IMG.hero, IMG.duplex],
  },
  {
    id: "5",
    slug: "6-bedroom-mansion-asokoro-abuja",
    title: "6-Bedroom Mansion with Cinema and Pool",
    location: "Asokoro, Abuja",
    price: 850_000_000,
    listingType: "buy",
    bedrooms: 6,
    bathrooms: 7,
    sizeSqm: 1100,
    verified: true,
    images: [IMG.hero, IMG.duplex],
  },
  {
    id: "6",
    slug: "2-bedroom-flat-gwarinpa-abuja",
    title: "Newly Built 2-Bedroom Flat",
    location: "Gwarinpa, Abuja",
    price: 4_500_000,
    listingType: "rent",
    bedrooms: 2,
    bathrooms: 2,
    sizeSqm: 110,
    verified: false,
    images: [IMG.apartment, IMG.bungalow],
  },
];

const CATEGORIES = [
  { label: "Residential Properties", count: "4,200+", icon: Home, key: "residential" },
  { label: "Luxury Homes", count: "860+", icon: Gem, key: "luxury" },
  { label: "Apartments", count: "3,100+", icon: Building2, key: "apartment" },
  { label: "Commercial Properties", count: "740+", icon: Store, key: "commercial" },
  { label: "Land and Plots", count: "1,950+", icon: Trees, key: "land" },
  { label: "Shortlet Apartments", count: "520+", icon: BedDouble, key: "shortlet" },
  { label: "Hotel Rooms", sub: "Verified rooms, priced per night", icon: Hotel, key: "hotel_room" },
  { label: "Event Halls", sub: "Weddings, meetings and parties", icon: PartyPopper, key: "event_hall" },
];

const REASONS = [
  { title: "Verified property listings", text: "Every listing is matched to a unique registration ID, GPS point and ownership paperwork before it goes live.", icon: BadgeCheck },
  { title: "Trusted agents", text: "Agents list only with verified documents and, when the owner is away, the owner's written authorization on file.", icon: UserCheck },
  { title: "Transparent pricing", text: "Clear prices, clear payment terms and no hidden agency surprises.", icon: ReceiptText },
  { title: "Secure transactions", text: "Duplicate and already-sold properties are blocked so you never chase a ghost listing.", icon: Lock },
  { title: "Location-based discovery", text: "Search around you, by neighbourhood or on the map, with schools and hospitals nearby.", icon: Compass },
  { title: "Professional support", text: "A real team to help with inspections, questions and disputes.", icon: Headset },
];

const LOCATIONS: {
  city: string;
  state: string;
  count: string;
  areas: { name: string; count: number }[];
}[] = [
  {
    city: "Abuja",
    state: "FCT",
    count: "5,400+",
    areas: [
      { name: "Maitama", count: 320 },
      { name: "Asokoro", count: 260 },
      { name: "Wuse II", count: 410 },
      { name: "Gwarinpa", count: 690 },
      { name: "Jahi", count: 240 },
      { name: "Lokogoma", count: 380 },
    ],
  },
  {
    city: "Lagos",
    state: "Lagos State",
    count: "7,900+",
    areas: [
      { name: "Lekki Phase 1", count: 880 },
      { name: "Ikoyi", count: 540 },
      { name: "Victoria Island", count: 610 },
      { name: "Ajah", count: 720 },
      { name: "Ikeja GRA", count: 330 },
      { name: "Yaba", count: 290 },
    ],
  },
  {
    city: "Port Harcourt",
    state: "Rivers State",
    count: "1,700+",
    areas: [
      { name: "Old GRA", count: 210 },
      { name: "Peter Odili Road", count: 180 },
      { name: "Rumuola", count: 160 },
      { name: "Trans-Amadi", count: 140 },
      { name: "Eleme", count: 90 },
    ],
  },
  {
    city: "Ibadan",
    state: "Oyo State",
    count: "950+",
    areas: [
      { name: "Bodija", count: 150 },
      { name: "Jericho", count: 110 },
      { name: "Akobo", count: 130 },
      { name: "Oluyole", count: 90 },
    ],
  },
  {
    city: "Enugu",
    state: "Enugu State",
    count: "780+",
    areas: [
      { name: "Independence Layout", count: 120 },
      { name: "Trans-Ekulu", count: 95 },
      { name: "GRA", count: 110 },
      { name: "Abakpa", count: 70 },
    ],
  },
  {
    city: "Kano",
    state: "Kano State",
    count: "640+",
    areas: [
      { name: "Nasarawa GRA", count: 100 },
      { name: "Bompai", count: 80 },
      { name: "Sharada", count: 70 },
    ],
  },
];

const TESTIMONIALS = [
  {
    name: "Adaeze Okonkwo",
    role: "Bought in Lekki, Lagos",
    quote: "I was nervous about buying from abroad. The verified badge and ownership checks gave me real confidence, and my inspection was booked within a day.",
    rating: 5,
  },
  {
    name: "Ibrahim Musa",
    role: "Rented in Wuse II, Abuja",
    quote: "No fake listings and no agents who vanish. The apartment was exactly as shown and still available when I called.",
    rating: 5,
  },
  {
    name: "Chidinma Eze",
    role: "Property owner, Port Harcourt",
    quote: "Listing my bungalow took ten minutes. The dashboard shows every inquiry, and the approval tracker keeps me informed.",
    rating: 4,
  },
];

export default function HomePage() {
  const navigate = useNavigate();
  const reveal = useScrollReveal();
  const featured = useFeaturedProperties(6);

  const [mode, setMode] = useState<"buy" | "rent">("buy");
  const [location, setLocation] = useState("");
  const [type, setType] = useState("any");
  const [price, setPrice] = useState("");
  const [beds, setBeds] = useState("any");
  const [activeCity, setActiveCity] = useState(LOCATIONS[0].city);

  const city = LOCATIONS.find((l) => l.city === activeCity) ?? LOCATIONS[0];

  const onSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const params = new URLSearchParams();
    // Hotel rooms and event halls have their own listing types, so the Buy/Rent tab does not apply to them.
    if (type !== "hotel_room" && type !== "event_hall") params.set("listing", mode);
    if (location.trim()) params.set("q", location.trim());
    if (type !== "any") params.set("category", type);
    if (price) params.set("maxPrice", price);
    if (beds !== "any") params.set("beds", beds);
    navigate(`/properties?${params.toString()}`);
  };

  return (
    <>
      <title>PrimeNest | Verified Properties in Nigeria</title>
      <meta
        name="description"
        content="Discover verified properties for sale, rent and shortlet across Abuja, Lagos, Port Harcourt and more. Trusted agents and secure transactions."
      />

      <section className={styles.hero}>
        <img src={IMG.hero} alt="" className={styles.heroImage} />
        <div className={styles.heroScrim} />
        <div className={styles.heroInner}>
          <span className={styles.eyebrow}>
            <ShieldCheck size={14} /> Nigeria's verified property marketplace
          </span>
          <h1 className={styles.heroTitle}>
            Find a Place You'll Love to Call Home.
          </h1>
          <p className={styles.heroText}>
            Discover verified properties, explore neighbourhoods, and connect
            with trusted real estate professionals.
          </p>

          <form className={styles.searchCard} onSubmit={onSearch}>
            <div className={styles.modeToggle} role="tablist" aria-label="Listing type">
              <button
                type="button"
                role="tab"
                aria-selected={mode === "buy"}
                className={`${styles.modeButton} ${mode === "buy" ? styles.modeActive : ""}`}
                onClick={() => {
                  setMode("buy");
                  setPrice("");
                }}
              >
                Buy
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "rent"}
                className={`${styles.modeButton} ${mode === "rent" ? styles.modeActive : ""}`}
                onClick={() => {
                  setMode("rent");
                  setPrice("");
                }}
              >
                Rent
              </button>
            </div>

            <div className={styles.fields}>
              <label className={styles.field}>
                <span>Location</span>
                <div className={styles.locationInput}>
                  <MapPin size={16} />
                  <Input
                    value={location}
                    onChange={(e) => setLocation(e.target.value)}
                    placeholder="City or neighbourhood"
                  />
                </div>
              </label>

              <div className={styles.field}>
                <span>Property type</span>
                <Select value={type} onValueChange={setType}>
                  <SelectTrigger>
                    <SelectValue placeholder="Any type" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="any">Any type</SelectItem>
                    <SelectItem value="residential">Residential</SelectItem>
                    <SelectItem value="luxury">Luxury Homes</SelectItem>
                    <SelectItem value="apartment">Apartments</SelectItem>
                    <SelectItem value="commercial">Commercial</SelectItem>
                    <SelectItem value="land">Land and Plots</SelectItem>
                    <SelectItem value="hotel_room">Hotel rooms</SelectItem>
                    <SelectItem value="event_hall">Event halls</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <label className={styles.field}>
                <span>{mode === "rent" ? "Your budget (₦ per year)" : "Your budget (₦)"}</span>
                <Input
                  value={price ? Number(price).toLocaleString("en-NG") : ""}
                  onChange={(e) => setPrice(e.target.value.replace(/\D/g, "").slice(0, 13))}
                  inputMode="numeric"
                  placeholder={mode === "rent" ? "e.g. 3,000,000" : "e.g. 150,000,000"}
                />
              </label>

              <div className={styles.field}>
                <span>Bedrooms</span>
                <Select value={beds} onValueChange={setBeds}>
                  <SelectTrigger>
                    <SelectValue placeholder="Any" />
                  </SelectTrigger>
                  <SelectContent>
                    <SelectItem value="any">Any</SelectItem>
                    <SelectItem value="1">1+</SelectItem>
                    <SelectItem value="2">2+</SelectItem>
                    <SelectItem value="3">3+</SelectItem>
                    <SelectItem value="4">4+</SelectItem>
                    <SelectItem value="5">5+</SelectItem>
                  </SelectContent>
                </Select>
              </div>

              <Button type="submit" size="lg" className={styles.searchButton}>
                <Search size={18} />
                Search
              </Button>
            </div>
          </form>
          <p style={{ margin: "var(--spacing-3) 0 0", textAlign: "center" }}>
            <Link
              to={`/request-property?listing=${mode}${price ? `&maxPrice=${price}` : ""}${location.trim() ? `&q=${encodeURIComponent(location.trim())}` : ""}`}
              style={{ color: "inherit", textDecoration: "underline", textUnderlineOffset: 3, fontWeight: 600 }}
            >
              Can't find it? Tell us your budget and what you need
            </Link>
          </p>
        </div>
      </section>

      <section className={styles.trustStrip}>
        <div className={styles.trustInner}>
          <div>
            <strong><CountUp text="12,000+" /></strong>
            <span>Verified listings</span>
          </div>
          <div>
            <strong><CountUp text="1,800+" /></strong>
            <span>Trusted agents</span>
          </div>
          <div>
            <strong><CountUp text="36" /></strong>
            <span>States covered</span>
          </div>
          <div>
            <strong><CountUp text="98%" /></strong>
            <span>Listings verified</span>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <div className={`${styles.container} ${styles.reveal}`} ref={reveal}>
          <div className={styles.sectionHead}>
            <div>
              <span className={styles.kicker}>Featured</span>
              <h2 className={styles.h2}>Handpicked, verified properties</h2>
            </div>
            <Link to="/properties" className={styles.viewAll}>
              View all properties <ArrowRight size={16} />
            </Link>
          </div>
          {featured.error ? (
            <p className={styles.loadError}>
              We couldn't load properties right now. Please refresh in a moment.
            </p>
          ) : (
            <div className={styles.propertyGrid}>
              {featured.loading
                ? Array.from({ length: 6 }).map((_, i) => (
                    <div key={i} className={styles.skeletonCard} aria-hidden />
                  ))
                : featured.properties.map((p) => (
                    <PropertyCard key={p.id} property={p} />
                  ))}
            </div>
          )}
        </div>
      </section>

      <section className={styles.section}>
        <div className={`${styles.container} ${styles.reveal}`} ref={reveal}>
          <div className={styles.sectionHeadCenter}>
            <span className={styles.kicker}>Browse by category</span>
            <h2 className={styles.h2}>Whatever you are looking for</h2>
          </div>
          <div className={styles.categoryGrid}>
            {CATEGORIES.map((c) => {
              const Icon = c.icon;
              return (
                <Link
                  key={c.key}
                  to={`/properties?category=${c.key}`}
                  className={styles.categoryCard}
                >
                  <span className={styles.categoryIcon}>
                    <Icon size={24} />
                  </span>
                  <span className={styles.categoryLabel}>{c.label}</span>
                  <span className={styles.categoryCount}>
                    {c.count ? <><CountUp text={c.count} /> listings</> : c.sub}
                  </span>
                  <ArrowRight size={18} className={styles.categoryArrow} />
                </Link>
              );
            })}
          </div>
        </div>
      </section>

      <section className={`${styles.section} ${styles.darkSection}`}>
        <div className={`${styles.container} ${styles.reveal}`} ref={reveal}>
          <div className={styles.sectionHeadCenter}>
            <span className={`${styles.kicker} ${styles.kickerLight}`}>Why PrimeNest</span>
            <h2 className={`${styles.h2} ${styles.h2Light}`}>
              Built on trust, not guesswork
            </h2>
          </div>
          <div className={styles.reasonGrid}>
            {REASONS.map((r) => {
              const Icon = r.icon;
              return (
                <div key={r.title} className={styles.reasonCard}>
                  <span className={styles.reasonIcon}>
                    <Icon size={22} />
                  </span>
                  <h3>{r.title}</h3>
                  <p>{r.text}</p>
                </div>
              );
            })}
          </div>
          <div style={{ display: "flex", justifyContent: "center", marginTop: "var(--spacing-8)" }}>
            <Button asChild size="lg" shape="pill">
              <Link to="/agents">Show available agents</Link>
            </Button>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <div className={`${styles.container} ${styles.reveal}`} ref={reveal}>
          <div className={styles.sectionHeadCenter}>
            <span className={styles.kicker}>Explore locations</span>
            <h2 className={styles.h2}>Discover neighbourhoods across Nigeria</h2>
          </div>

          <div className={styles.cityTabs} role="tablist">
            {LOCATIONS.map((l) => (
              <button
                key={l.city}
                type="button"
                role="tab"
                aria-selected={l.city === activeCity}
                className={`${styles.cityTab} ${l.city === activeCity ? styles.cityTabActive : ""}`}
                onClick={() => setActiveCity(l.city)}
              >
                {l.city}
              </button>
            ))}
          </div>

          <div className={styles.cityPanel}>
            <div className={styles.cityInfo}>
              <Landmark size={28} className={styles.cityIcon} />
              <h3>{city.city}</h3>
              <p>
                {city.state} · <CountUp key={city.city} text={city.count} /> properties
              </p>
              <Button asChild shape="pill" className={styles.cityCta}>
                <Link to={`/properties?q=${encodeURIComponent(city.city)}`}>
                  Browse {city.city} <ArrowRight size={16} />
                </Link>
              </Button>
            </div>
            <div className={styles.areaGrid}>
              {city.areas.map((a) => (
                <Link
                  key={a.name}
                  to={`/properties?q=${encodeURIComponent(a.name)}`}
                  className={styles.areaChip}
                >
                  <span>{a.name}</span>
                  <small>
                    <CountUp text={String(a.count)} /> homes
                  </small>
                </Link>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className={styles.section}>
        <div className={`${styles.container} ${styles.reveal}`} ref={reveal}>
          <div className={styles.sectionHeadCenter}>
            <span className={styles.kicker}>Testimonials</span>
            <h2 className={styles.h2}>Loved by buyers, renters and owners</h2>
          </div>
          <div className={styles.testimonialGrid}>
            {TESTIMONIALS.map((t) => (
              <figure key={t.name} className={styles.testimonial}>
                <div className={styles.stars} aria-label={`${t.rating} out of 5`}>
                  {Array.from({ length: 5 }).map((_, i) => (
                    <Star
                      key={i}
                      size={16}
                      fill={i < t.rating ? "currentColor" : "none"}
                    />
                  ))}
                </div>
                <blockquote>{t.quote}</blockquote>
                <figcaption>
                  <span className={styles.avatar}>
                    {t.name
                      .split(" ")
                      .map((n) => n[0])
                      .join("")}
                  </span>
                  <span>
                    <strong>{t.name}</strong>
                    <small>{t.role}</small>
                  </span>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      <section className={styles.ctaSection}>
        <div className={`${styles.ctaCard} ${styles.reveal}`} ref={reveal}>
          <h2>Ready to Find Your Next Property?</h2>
          <p>
            Join thousands of Nigerians buying, renting and listing with
            confidence.
          </p>
          <div className={styles.ctaButtons}>
            <Button asChild size="lg" shape="pill" className={styles.ctaPrimary}>
              <Link to="/properties">Explore Properties</Link>
            </Button>
            <Button asChild size="lg" shape="pill" variant="outline" className={styles.ctaSecondary}>
              <Link to="/list-property">List Your Property</Link>
            </Button>
          </div>
        </div>
      </section>
    </>
  );
}

