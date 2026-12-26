import { useState } from "react";
import { Link } from "react-router-dom";
import {
  BadgeCheck,
  Bath,
  BedDouble,
  ChevronLeft,
  ChevronRight,
  Heart,
  MapPin,
  Ruler,
  Users,
} from "lucide-react";
import { Button } from "./Button";
import { formatNaira } from "../helpers/formatNaira";
import { useFavourites } from "../helpers/useFavourites";
import styles from "./PropertyCard.module.css";

export type PropertySummary = {
  id: string;
  slug: string;
  title: string;
  location: string;
  price: number;
  listingType: "buy" | "rent" | "shortlet" | "event";
  category?: string;
  capacity?: number | null;
  bedrooms: number;
  bathrooms: number;
  sizeSqm: number;
  verified: boolean;
  images: string[];
};

const STATUS_LABEL: Record<PropertySummary["listingType"], string> = {
  buy: "For Sale",
  rent: "For Rent",
  shortlet: "Shortlet",
  event: "Event hall",
};

const PRICE_SUFFIX: Record<PropertySummary["listingType"], string> = {
  buy: "",
  rent: " / year",
  shortlet: " / night",
  event: " / event",
};

export const PropertyCard = ({
  property,
  layout = "grid",
}: {
  property: PropertySummary;
  layout?: "grid" | "list";
}) => {
  const [imageIndex, setImageIndex] = useState(0);
  const { isSaved, toggle } = useFavourites();
  const saved = isSaved(property.id);
  const total = property.images.length;

  const step = (dir: 1 | -1) => (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setImageIndex((i) => (i + dir + total) % total);
  };

  return (
    <article
      className={`${styles.card} ${layout === "list" ? styles.list : ""}`}
    >
      <div className={styles.media}>
        <img
          src={property.images[imageIndex]}
          alt={property.title}
          className={styles.image}
          loading="lazy"
        />
        <div className={styles.scrim} />

        <div className={styles.topRow}>
          <span
            className={`${styles.status} ${
              property.listingType === "buy" ? styles.statusSale : ""
            }`}
          >
            {property.category === "hotel_room" ? "Hotel room" : STATUS_LABEL[property.listingType]}
          </span>
          <button
            type="button"
            className={`${styles.fav} ${saved ? styles.favActive : ""}`}
            aria-pressed={saved}
            aria-label={saved ? "Remove from favourites" : "Save to favourites"}
            onClick={(e) => {
              e.preventDefault();
              toggle(property.id);
            }}
          >
            <Heart size={18} fill={saved ? "currentColor" : "none"} />
          </button>
        </div>

        {total > 1 && (
          <>
            <button
              type="button"
              className={`${styles.arrow} ${styles.arrowLeft}`}
              onClick={step(-1)}
              aria-label="Previous photo"
            >
              <ChevronLeft size={18} />
            </button>
            <button
              type="button"
              className={`${styles.arrow} ${styles.arrowRight}`}
              onClick={step(1)}
              aria-label="Next photo"
            >
              <ChevronRight size={18} />
            </button>
            <div className={styles.dots} aria-hidden>
              {property.images.map((_, i) => (
                <span
                  key={i}
                  className={`${styles.dot} ${i === imageIndex ? styles.dotActive : ""}`}
                />
              ))}
            </div>
          </>
        )}

        {property.verified && (
          <span className={styles.verified}>
            <BadgeCheck size={14} />
            Verified
          </span>
        )}
      </div>

      <div className={styles.body}>
        <div className={styles.priceRow}>
          <span className={styles.price}>{formatNaira(property.price)}</span>
          <span className={styles.priceSuffix}>
            {PRICE_SUFFIX[property.listingType]}
          </span>
        </div>
        <h3 className={styles.title}>{property.title}</h3>
        <p className={styles.location}>
          <MapPin size={14} />
          {property.location}
        </p>

        <div className={styles.specs}>
          {property.category === "event_hall" ? (
            <span>
              <Users size={16} />
              {property.capacity ? `Up to ${property.capacity.toLocaleString("en-NG")} guests` : "Event hall"}
            </span>
          ) : (
            <>
              <span>
                <BedDouble size={16} />
                {property.bedrooms === 0 ? "Studio" : `${property.bedrooms} Beds`}
              </span>
              <span>
                <Bath size={16} />
                {property.bathrooms} Baths
              </span>
            </>
          )}
          <span>
            <Ruler size={16} />
            {property.sizeSqm.toLocaleString("en-NG")} sqm
          </span>
        </div>

        <Button asChild variant="outline" className={styles.cta}>
          <Link to={`/property/${property.slug}`}>View Details</Link>
        </Button>
      </div>
    </article>
  );
};

