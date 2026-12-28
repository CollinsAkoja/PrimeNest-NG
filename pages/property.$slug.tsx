import { useMemo, useState } from "react";
import { Link, useParams } from "react-router";
import { AgentLink } from "../components/AgentLink";
import {
  BadgeCheck,
  Bath,
  BedDouble,
  Building2,
  Check,
  ChevronRight,
  Compass,
  DoorOpen,
  Eye,
  Flag,
  GraduationCap,
  Heart,
  HeartPulse,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Play,
  Ruler,
  Share2,
  ShieldAlert,
  ShoppingBag,
  CalendarCheck,
  Users,
} from "lucide-react";
import { Button } from "../components/Button";
import { Skeleton } from "../components/Skeleton";
import { ImageGallery } from "../components/ImageGallery";
import { PropertyMap, MapMarker } from "../components/PropertyMap";
import { PropertyCard } from "../components/PropertyCard";
import { InspectionDialog } from "../components/InspectionDialog";
import { InquiryDialog } from "../components/InquiryDialog";
import { ReportListingDialog } from "../components/ReportListingDialog";
import { WalkthroughViewer } from "../components/WalkthroughViewer";
import { useWalkthrough } from "../helpers/useWalkthrough";
import { useTour } from "../helpers/useTour";
import { DoorTourViewer } from "../components/DoorTourViewer";
import { useFavourites } from "../helpers/useFavourites";
import { useProperty } from "../helpers/useProperty";
import { useSimilarProperties } from "../helpers/useSimilarProperties";
import { useNearbyFacilities, Facility } from "../helpers/useNearbyFacilities";
import { CATEGORY_LABEL, LISTING_LABEL, PRICE_SUFFIX, toSummary } from "../helpers/propertyMapper";
import { formatNaira } from "../helpers/formatNaira";
import { toast } from "../helpers/toast";
import styles from "./property.$slug.module.css";

const FACILITY_META: Record<Facility["kind"], { label: string; icon: typeof GraduationCap }> = {
  school: { label: "Schools", icon: GraduationCap },
  hospital: { label: "Hospitals and clinics", icon: HeartPulse },
  shopping: { label: "Shopping", icon: ShoppingBag },
};

const formatDistance = (m: number) => (m < 1000 ? `${Math.round(m / 10) * 10} m` : `${(m / 1000).toFixed(1)} km`);

function PaymentNote({ listing }: { listing: "buy" | "rent" | "shortlet" | "event" }) {
  if (listing === "buy") {
    return <>Payment terms, including any instalment plan, are agreed with the agent and written into the sale agreement.</>;
  }
  if (listing === "rent") {
    return <>Rent is quoted per year. Any agency, legal or caution fees are confirmed by the agent in writing before you pay.</>;
  }
  if (listing === "event") {
    return <>The price is per event. Any deposit, cleaning, power or damage charges are confirmed by the agent in writing before you pay.</>;
  }
  return <>The rate is per night. Cleaning or caution fees, if any, are confirmed before you book.</>;
}

export default function PropertyDetailsPage() {
  const { slug } = useParams();
  const { data: property, isLoading, isError, refetch } = useProperty(slug);
  const similar = useSimilarProperties(property);
  const nearby = useNearbyFacilities(property?.latitude, property?.longitude);

  const { isSaved, toggle } = useFavourites();
  const saved = property ? isSaved(property.id) : false;
  const [inspectOpen, setInspectOpen] = useState(false);
  const [inquiryOpen, setInquiryOpen] = useState(false);
  const [reportOpen, setReportOpen] = useState(false);
  const [walkOpen, setWalkOpen] = useState(false);
  const walk = useWalkthrough(property?.id, property?.images ?? []);
  const tour = useTour(property?.id);
  const [tourOpen, setTourOpen] = useState(false);

  const markers = useMemo<MapMarker[]>(
    () =>
      property
        ? [
            {
              id: property.id,
              slug: property.slug,
              title: property.title,
              priceLabel: formatNaira(Number(property.price)),
              lat: property.latitude,
              lng: property.longitude,
            },
          ]
        : [],
    [property],
  );
  const extras = useMemo(() => nearby.data ?? [], [nearby.data]);

  if (isLoading) {
    return (
      <div className={styles.page}>
        <Skeleton className={styles.skTitle} />
        <Skeleton className={styles.skGallery} />
        <Skeleton className={styles.skBlock} />
      </div>
    );
  }

  if (isError) {
    return (
      <div className={styles.page}>
        <div className={styles.state}>
          <h1>We couldn't load this property</h1>
          <p>Please check your connection and try again.</p>
          <Button onClick={() => refetch()}>Try again</Button>
        </div>
      </div>
    );
  }

  if (!property) {
    return (
      <div className={styles.page}>
        <title>Property not found | PrimeNest</title>
        <div className={styles.state}>
          <h1>This property isn't available</h1>
          <p>It may have been rented, sold or removed, or the link may be incorrect.</p>
          <Button asChild>
            <Link to="/properties">Browse available properties</Link>
          </Button>
        </div>
      </div>
    );
  }

  const price = Number(property.price);
  const priceText = formatNaira(price) + PRICE_SUFFIX[property.listing_type];
  const location = [property.neighbourhood, property.city, property.state].filter(Boolean).join(", ");
  const agentName = property.contact_name ?? "PrimeNest agent";
  const phone = property.contact_phone ?? "";
  const whatsappDigits = phone.replace(/\D/g, "");
  const pageUrl = `${window.location.origin}/property/${property.slug}`;
  const whatsappText = `Hello ${agentName}, I'm interested in "${property.title}" (ID ${property.registration_id}). ${pageUrl}`;
  const whatsappHref = whatsappDigits ? `https://wa.me/${whatsappDigits}?text=${encodeURIComponent(whatsappText)}` : "";
  const directionsHref = `https://www.google.com/maps/dir/?api=1&destination=${property.latitude},${property.longitude}`;
  const isVerified = property.verification_status === "verified";

  const share = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title: property.title, url: pageUrl });
        return;
      }
      await navigator.clipboard.writeText(pageUrl);
      toast("Link copied to your clipboard.");
    } catch {
      /* user dismissed the share sheet */
    }
  };

  const jsonLd = JSON.stringify({
    "@context": "https://schema.org",
    "@type": "RealEstateListing",
    name: property.title,
    description: property.description,
    url: pageUrl,
    image: property.images,
    datePosted: property.created_at,
    offers: { "@type": "Offer", price, priceCurrency: "NGN" },
    about: {
      "@type": "Residence",
      numberOfBedrooms: property.bedrooms,
      numberOfBathroomsTotal: property.bathrooms,
      floorSize: { "@type": "QuantitativeValue", value: Number(property.size_sqm), unitCode: "MTK" },
      address: {
        "@type": "PostalAddress",
        streetAddress: property.address,
        addressLocality: property.city,
        addressRegion: property.state,
        addressCountry: "NG",
      },
      geo: { "@type": "GeoCoordinates", latitude: property.latitude, longitude: property.longitude },
    },
  }).replace(/</g, "\\u003c");

  const specs = [
    ...(property.category === "event_hall"
      ? [{ icon: Users, label: "Capacity", value: property.capacity ? `${property.capacity.toLocaleString("en-NG")} guests` : "Not stated" }]
      : [{ icon: BedDouble, label: "Bedrooms", value: property.bedrooms === 0 ? "Studio" : String(property.bedrooms) }]),
    { icon: Bath, label: property.category === "event_hall" ? "Restrooms" : "Bathrooms", value: String(property.bathrooms) },
    ...(property.category === "hotel_room" && property.capacity ? [{ icon: Users, label: "Sleeps", value: `${property.capacity} guests` }] : []),
    { icon: Ruler, label: "Size", value: `${Number(property.size_sqm).toLocaleString("en-NG")} sqm` },
    { icon: Building2, label: "Category", value: CATEGORY_LABEL[property.category] },
    { icon: Compass, label: "Listing", value: LISTING_LABEL[property.listing_type] },
    { icon: Eye, label: "Views", value: property.view_count.toLocaleString("en-NG") },
  ];

  const grouped = (["school", "hospital", "shopping"] as const).map((kind) => ({
    kind,
    items: extras.filter((f) => f.kind === kind),
  }));

  return (
    <>
      <title>{`${property.title} in ${property.city} | PrimeNest`}</title>
      <meta name="description" content={`${property.title} in ${location}. ${property.description}`.slice(0, 158)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd }} />

      <div className={styles.page}>
        <nav className={styles.crumbs} aria-label="Breadcrumb">
          <Link to="/">Home</Link>
          <ChevronRight size={14} />
          <Link to={`/properties?listing=${property.listing_type}`}>{LISTING_LABEL[property.listing_type]}</Link>
          <ChevronRight size={14} />
          <Link to={`/properties?q=${encodeURIComponent(property.city)}`}>{property.city}</Link>
        </nav>

        <header className={styles.header}>
          <div className={styles.headText}>
            <div className={styles.tags}>
              <span className={styles.tag}>{LISTING_LABEL[property.listing_type]}</span>
              <span className={styles.tagOutline}>{CATEGORY_LABEL[property.category]}</span>
            </div>
            <h1>{property.title}</h1>
            <p className={styles.address}>
              <MapPin size={16} /> {property.address}
              {property.unit_label ? `, ${property.unit_label}` : ""}, {location}
            </p>
          </div>
          <div className={styles.headSide}>
            <p className={styles.price}>{priceText}</p>
            <div className={styles.headActions}>
              <Button
                variant="outline"
                size="icon-md"
                aria-pressed={saved}
                aria-label={saved ? "Remove from favourites" : "Save to favourites"}
                onClick={() => toggle(property.id)}
                className={saved ? styles.savedBtn : ""}
              >
                <Heart size={18} fill={saved ? "currentColor" : "none"} />
              </Button>
              <Button variant="outline" size="icon-md" aria-label="Share this property" onClick={share}>
                <Share2 size={18} />
              </Button>
            </div>
          </div>
        </header>

        <ImageGallery images={property.images} title={property.title} />

        <div className={`${styles.banner} ${isVerified ? styles.bannerVerified : styles.bannerPending}`}>
          <span className={styles.bannerIcon}>{isVerified ? <BadgeCheck size={26} /> : <ShieldAlert size={26} />}</span>
          <div>
            <strong>{isVerified ? "Verified property" : "Verification in progress"}</strong>
            <p>
              {isVerified
                ? `Ownership, location and availability checked by the PrimeNest team${
                    property.verified_at
                      ? ` on ${new Date(property.verified_at).toLocaleDateString("en-NG", { day: "numeric", month: "long", year: "numeric" })}`
                      : ""
                  }.`
                : "This listing has not completed verification yet."}
              {property.listed_by === "agent" && " Listed by an agent on the owner's behalf, with the owner's written authorization on file."}
            </p>
          </div>
          <span className={styles.regId}>
            <small>Registration ID</small>
            {property.registration_id}
          </span>
        </div>
        {(walk.data?.length ?? 0) > 1 && (
          <p style={{ margin: "0.75rem 0 0" }}>
            <Button variant="outline" shape="pill" onClick={() => setWalkOpen(true)}>
              <Play size={16} /> Virtual walkthrough ({walk.data!.length} photos)
            </Button>
          </p>
        )}
        {(tour.data?.doors.length ?? 0) > 0 && (
          <p style={{ margin: "0.5rem 0 0" }}>
            <Button variant="outline" shape="pill" onClick={() => setTourOpen(true)}>
              <DoorOpen size={16} /> Take the door tour ({tour.data!.doors.length} door{tour.data!.doors.length === 1 ? "" : "s"})
            </Button>
          </p>
        )}
        {isVerified && (
          <p style={{ margin: "0.5rem 0 0", textAlign: "right" }}>
            <Button variant="ghost" size="sm" onClick={() => setReportOpen(true)}>
              <Flag size={14} /> Report this listing
            </Button>
          </p>
        )}

        <div className={styles.columns}>
          <div className={styles.main}>
            <section className={styles.card}>
              <h2>Overview</h2>
              <div className={styles.specs}>
                {specs.map(({ icon: Icon, label, value }) => (
                  <div key={label} className={styles.spec}>
                    <Icon size={20} />
                    <span>{label}</span>
                    <strong>{value}</strong>
                  </div>
                ))}
              </div>
            </section>

            <section className={styles.card}>
              <h2>About this property</h2>
              <p className={styles.description}>{property.description}</p>
              {property.features.length > 0 && (
                <ul className={styles.features}>
                  {property.features.map((f) => (
                    <li key={f}>
                      <Check size={15} /> {f}
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className={styles.card}>
              <h2>Price and payment</h2>
              <div className={styles.payRow}>
                <div>
                  <small>{LISTING_LABEL[property.listing_type]}</small>
                  <p className={styles.payPrice}>{priceText}</p>
                </div>
              </div>
              <p className={styles.note}>
                <PaymentNote listing={property.listing_type} />
              </p>
              <p className={styles.safety}>
                <ShieldAlert size={16} />
                Inspect first, and pay only into an account you have confirmed with the agent in writing.
              </p>
            </section>

            <section className={styles.card}>
              <div className={styles.cardHead}>
                <h2>Location</h2>
                <Button asChild variant="outline" size="sm" shape="pill">
                  <a href={directionsHref} target="_blank" rel="noopener noreferrer">
                    <Compass size={15} /> Get directions
                  </a>
                </Button>
              </div>
              <PropertyMap markers={markers} focusId={property.id} extras={extras} className={styles.map} zoom={15} />

              <h3 className={styles.subhead}>Nearby facilities</h3>
              {nearby.isLoading ? (
                <div className={styles.facilityGrid}>
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className={styles.skFacility} />
                  ))}
                </div>
              ) : nearby.isError ? (
                <p className={styles.muted}>Nearby places couldn't be loaded right now. The map above still shows the property location.</p>
              ) : extras.length === 0 ? (
                <p className={styles.muted}>No schools, hospitals or shopping centres were found within 2.5 km on OpenStreetMap.</p>
              ) : (
                <div className={styles.facilityGrid}>
                  {grouped.map(({ kind, items }) => {
                    const { label, icon: Icon } = FACILITY_META[kind];
                    return (
                      <div key={kind} className={styles.facility}>
                        <h4>
                          <Icon size={16} /> {label}
                        </h4>
                        {items.length === 0 ? (
                          <p className={styles.muted}>None found nearby</p>
                        ) : (
                          <ul>
                            {items.map((f) => (
                              <li key={f.id}>
                                <span>{f.name}</span>
                                <small>{formatDistance(f.distanceM)}</small>
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>

          <aside className={styles.aside}>
            <div className={styles.agentCard}>
              <div className={styles.agentTop}>
                <span className={styles.avatar}>
                  {agentName
                    .split(" ")
                    .slice(0, 2)
                    .map((w) => w[0])
                    .join("")
                    .toUpperCase()}
                </span>
                <div>
                  <strong>{agentName}</strong>
                  <small>Listing agent</small>
                </div>
              </div>
              <AgentLink ownerId={property.owner_id} />
              <p className={styles.agentPrice}>{priceText}</p>
              <div className={styles.agentActions}>
                {whatsappHref && (
                  <Button asChild size="lg" className={styles.whatsapp}>
                    <a href={whatsappHref} target="_blank" rel="noopener noreferrer">
                      <MessageCircle size={18} /> WhatsApp inquiry
                    </a>
                  </Button>
                )}
                {phone && (
                  <Button asChild size="lg" variant="outline">
                    <a href={`tel:${phone.replace(/[^\d+]/g, "")}`}>
                      <Phone size={18} /> Contact agent
                    </a>
                  </Button>
                )}
                <Button size="lg" variant="outline" onClick={() => setInquiryOpen(true)}>
                  <Mail size={18} /> Send inquiry
                </Button>
                {whatsappDigits && (
                  <Button size="lg" variant="outline" onClick={() => setInspectOpen(true)}>
                    <CalendarCheck size={18} /> Schedule inspection
                  </Button>
                )}
              </div>
            </div>
          </aside>
        </div>

        {similar.data && similar.data.length > 0 && (
          <section className={styles.similar}>
            <h2>Similar properties</h2>
            <div className={styles.similarGrid}>
              {similar.data.map((r) => (
                <PropertyCard key={r.id} property={toSummary(r)} />
              ))}
            </div>
          </section>
        )}
      </div>

      <div className={styles.mobileBar}>
        <div>
          <small>{LISTING_LABEL[property.listing_type]}</small>
          <strong>{priceText}</strong>
        </div>
        {whatsappHref && (
          <Button asChild className={styles.whatsapp}>
            <a href={whatsappHref} target="_blank" rel="noopener noreferrer">
              <MessageCircle size={16} /> WhatsApp
            </a>
          </Button>
        )}
      </div>

      <ReportListingDialog open={reportOpen} onOpenChange={setReportOpen} propertyId={property.id} />
      <WalkthroughViewer open={walkOpen} onOpenChange={setWalkOpen} steps={walk.data ?? []} title={property.title} />
      {tour.data && tour.data.doors.length > 0 && <DoorTourViewer open={tourOpen} onOpenChange={setTourOpen} tour={tour.data} title={property.title} />}

      <InquiryDialog
        open={inquiryOpen}
        onOpenChange={setInquiryOpen}
        propertyId={property.id}
        propertyTitle={property.title}
        registrationId={property.registration_id}
      />

      {whatsappDigits && (
        <InspectionDialog
          open={inspectOpen}
          onOpenChange={setInspectOpen}
          propertyId={property.id}
          propertyTitle={property.title}
          registrationId={property.registration_id}
          agentName={agentName}
          agentWhatsapp={whatsappDigits}
        />
      )}
    </>
  );
}

