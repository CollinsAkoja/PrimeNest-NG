import { Link } from "react-router-dom";
import { LocateFixed, RotateCcw, UserRound, X } from "lucide-react";
import { Input } from "./Input";
import { Button } from "./Button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "./Select";
import type { SearchFilters as Filters } from "../helpers/useSearchProperties";
import styles from "./SearchFilters.module.css";

type Props = {
  value: Filters;
  onChange: (patch: Partial<Filters>) => void;
  onReset: () => void;
  onUseLocation: () => void;
  locating: boolean;
  className?: string;
};

const ANY = "__any";
const toSel = (v: string) => (v === "" ? ANY : v);
const fromSel = (v: string) => (v === ANY ? "" : v);

const LISTING_OPTIONS: { value: Filters["listing"]; label: string }[] = [
  { value: "", label: "All" },
  { value: "buy", label: "Buy" },
  { value: "rent", label: "Rent" },
  { value: "shortlet", label: "Shortlet" },
  { value: "event", label: "Events" },
];

export const SearchFilters = ({ value, onChange, onReset, onUseLocation, locating, className }: Props) => {
  const hasLocation = value.lat !== "" && value.lng !== "";
  const requestParams = new URLSearchParams();
  if (value.q) requestParams.set("q", value.q);
  (["listing", "category", "minPrice", "maxPrice", "beds"] as const).forEach((k) => {
    if (value[k]) requestParams.set(k, value[k]);
  });

  return (
    <div className={`${styles.panel} ${className ?? ""}`}>
      <div className={styles.head}>
        <h2>Filters</h2>
        <button type="button" className={styles.reset} onClick={onReset}>
          <RotateCcw size={14} /> Reset
        </button>
      </div>

      <label className={styles.field}>
        <span>Location or keyword</span>
        <Input
          value={value.q}
          onChange={(e) => onChange({ q: e.target.value })}
          placeholder="Neighbourhood, city, street…"
        />
      </label>

      <div className={styles.field}>
        <span>Listing type</span>
        <div className={styles.segment} role="group" aria-label="Listing type">
          {LISTING_OPTIONS.map((o) => (
            <button
              key={o.label}
              type="button"
              aria-pressed={value.listing === o.value}
              className={`${styles.segmentBtn} ${value.listing === o.value ? styles.segmentActive : ""}`}
              onClick={() => onChange({ listing: o.value })}
            >
              {o.label}
            </button>
          ))}
        </div>
      </div>

      <div className={styles.field}>
        <span>Property category</span>
        <Select value={toSel(value.category)} onValueChange={(v) => onChange({ category: fromSel(v) })}>
          <SelectTrigger>
            <SelectValue placeholder="All categories" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ANY}>All categories</SelectItem>
            <SelectItem value="residential">Residential</SelectItem>
            <SelectItem value="luxury">Luxury Homes</SelectItem>
            <SelectItem value="apartment">Apartments</SelectItem>
            <SelectItem value="commercial">Commercial</SelectItem>
            <SelectItem value="land">Land and Plots</SelectItem>
            <SelectItem value="shortlet">Shortlet Apartments</SelectItem>
            <SelectItem value="hotel_room">Hotel rooms</SelectItem>
            <SelectItem value="event_hall">Event halls</SelectItem>
          </SelectContent>
        </Select>
      </div>

      <div className={styles.field}>
        <span>Price (₦)</span>
        <div className={styles.pair}>
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            placeholder="Min"
            value={value.minPrice}
            onChange={(e) => onChange({ minPrice: e.target.value })}
          />
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            placeholder="Max"
            value={value.maxPrice}
            onChange={(e) => onChange({ maxPrice: e.target.value })}
          />
        </div>
      </div>

      <div className={styles.pair}>
        <div className={styles.field}>
          <span>Bedrooms</span>
          <Select value={toSel(value.beds)} onValueChange={(v) => onChange({ beds: fromSel(v) })}>
            <SelectTrigger>
              <SelectValue placeholder="Any" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>Any</SelectItem>
              {[1, 2, 3, 4, 5, 6].map((n) => (
                <SelectItem key={n} value={String(n)}>
                  {n}+
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className={styles.field}>
          <span>Bathrooms</span>
          <Select value={toSel(value.baths)} onValueChange={(v) => onChange({ baths: fromSel(v) })}>
            <SelectTrigger>
              <SelectValue placeholder="Any" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value={ANY}>Any</SelectItem>
              {[1, 2, 3, 4, 5].map((n) => (
                <SelectItem key={n} value={String(n)}>
                  {n}+
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      </div>

      <div className={styles.field}>
        <span>Size (sqm)</span>
        <div className={styles.pair}>
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            placeholder="Min"
            value={value.minSize}
            onChange={(e) => onChange({ minSize: e.target.value })}
          />
          <Input
            type="number"
            inputMode="numeric"
            min={0}
            placeholder="Max"
            value={value.maxSize}
            onChange={(e) => onChange({ maxSize: e.target.value })}
          />
        </div>
      </div>

      <div className={styles.field}>
        <span>Near me</span>
        {hasLocation ? (
          <div className={styles.nearRow}>
            <Select value={value.radiusKm} onValueChange={(v) => onChange({ radiusKm: v })}>
              <SelectTrigger>
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {["2", "5", "10", "25", "50", "100"].map((km) => (
                  <SelectItem key={km} value={km}>
                    Within {km} km
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Button
              type="button"
              variant="outline"
              size="icon-md"
              aria-label="Clear my location"
              onClick={() => onChange({ lat: "", lng: "" })}
            >
              <X size={16} />
            </Button>
          </div>
        ) : (
          <Button type="button" variant="outline" onClick={onUseLocation} disabled={locating}>
            <LocateFixed size={16} />
            {locating ? "Finding you…" : "Use my current location"}
          </Button>
        )}
      </div>

      <div className={styles.field}>
        <span>Agents</span>
        <Button asChild variant="outline">
          <Link to="/agents">
            <UserRound size={16} /> Show available agents
          </Link>
        </Button>
      </div>

      <div className={styles.field}>
        <span>Can't find it?</span>
        <Button asChild variant="outline">
          <Link to={`/request-property?${requestParams.toString()}`}>Tell us your budget</Link>
        </Button>
      </div>
    </div>
  );
};

