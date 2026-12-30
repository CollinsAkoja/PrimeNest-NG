import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router";
import { LayoutGrid, List, Map as MapIcon, SearchX, SlidersHorizontal } from "lucide-react";
import { Button } from "../components/Button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "../components/Select";
import { Sheet, SheetContent, SheetTitle, SheetTrigger } from "../components/Sheet";
import { PropertyCard } from "../components/PropertyCard";
import { PropertyMap, MapMarker } from "../components/PropertyMap";
import { SearchFilters } from "../components/SearchFilters";
import { useDebounce } from "../helpers/useDebounce";
import { useSearchProperties, SearchFilters as Filters } from "../helpers/useSearchProperties";
import { toSummary, PRICE_SUFFIX } from "../helpers/propertyMapper";
import { formatNaira } from "../helpers/formatNaira";
import { toast } from "../helpers/toast";
import styles from "./properties.module.css";

type View = "grid" | "list" | "map";
type Draft = Filters & { view: View };

const EMPTY: Draft = {
  q: "",
  listing: "",
  category: "",
  minPrice: "",
  maxPrice: "",
  beds: "",
  baths: "",
  minSize: "",
  maxSize: "",
  sort: "newest",
  lat: "",
  lng: "",
  radiusKm: "10",
  view: "grid",
};

const LISTINGS = ["buy", "rent", "shortlet", "event"];
const CATEGORIES = ["residential", "luxury", "apartment", "commercial", "land", "shortlet", "hotel_room", "event_hall"];
const SORTS = ["newest", "price_asc", "price_desc", "popular"];
const VIEWS = ["grid", "list", "map"];
const KEYS: (keyof Draft)[] = [
  "q", "listing", "category", "minPrice", "maxPrice", "beds", "baths",
  "minSize", "maxSize", "sort", "lat", "lng", "radiusKm", "view",
];

function parse(sp: URLSearchParams): Draft {
  const text = (k: string) => (sp.get(k) ?? "").slice(0, 80);
  const numeric = (k: string) => {
    const v = (sp.get(k) ?? "").trim();
    return v !== "" && Number.isFinite(Number(v)) ? v : "";
  };
  const pick = <T extends string>(k: string, allowed: string[], fallback: T): T => {
    const v = sp.get(k) ?? "";
    return (allowed.includes(v) ? v : fallback) as T;
  };
  return {
    q: text("q"),
    listing: pick<Filters["listing"]>("listing", LISTINGS, ""),
    category: pick("category", CATEGORIES, ""),
    minPrice: numeric("minPrice"),
    maxPrice: numeric("maxPrice"),
    beds: numeric("beds"),
    baths: numeric("baths"),
    minSize: numeric("minSize"),
    maxSize: numeric("maxSize"),
    sort: pick<Filters["sort"]>("sort", SORTS, "newest"),
    lat: numeric("lat"),
    lng: numeric("lng"),
    radiusKm: numeric("radiusKm") || "10",
    view: pick<View>("view", VIEWS, "grid"),
  };
}

function serialize(d: Draft): string {
  const out = new URLSearchParams();
  KEYS.forEach((k) => {
    const v = d[k];
    if (v === "" || v === EMPTY[k]) return;
    if (k === "radiusKm" && (d.lat === "" || d.lng === "")) return;
    out.set(k, v);
  });
  return out.toString();
}

/** Carries the visitor's current search into the "tell us what you're looking for" form. */
function requestLink(d: Draft): string {
  const p = new URLSearchParams();
  if (d.q) p.set("q", d.q);
  (["listing", "category", "minPrice", "maxPrice", "beds"] as const).forEach((k) => {
    if (d[k]) p.set(k, d[k]);
  });
  return `/request-property?${p.toString()}`;
}

const HEADING: Record<string, string> = {
  buy: "Properties for sale",
  rent: "Properties for rent",
  shortlet: "Shortlet apartments",
  event: "Event halls for hire",
};

const CATEGORY_HEADING: Record<string, string> = {
  hotel_room: "Hotel rooms",
  event_hall: "Event halls for hire",
};

export default function PropertiesPage() {
  const navigate = useNavigate();
  const [sp, setSp] = useSearchParams();
  const urlCanonical = serialize(parse(sp));

  const [draft, setDraft] = useState<Draft>(() => parse(sp));
  const debounced = useDebounce(draft, 350);
  const [locating, setLocating] = useState(false);
  const [sheetOpen, setSheetOpen] = useState(false);

  // URL changed from outside (header links, back button): pull it into the form
  useEffect(() => {
    if (urlCanonical !== serialize(debounced)) setDraft(parse(sp));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [urlCanonical]);

  // form changed: reflect it in the URL so the search can be shared
  useEffect(() => {
    const next = serialize(debounced);
    if (next !== urlCanonical) setSp(new URLSearchParams(next), { replace: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);

  const queryFilters = useMemo<Filters>(() => {
    const { view: _view, ...rest } = debounced;
    return rest;
  }, [debounced]);

  const { data, isLoading, isFetching, isError, fetchNextPage, hasNextPage, isFetchingNextPage, refetch } =
    useSearchProperties(queryFilters);

  const rows = useMemo(() => (data ? data.pages.flat() : []), [data]);
  const cards = useMemo(() => rows.map(toSummary), [rows]);
  const markers = useMemo<MapMarker[]>(
    () =>
      rows.map((r) => ({
        id: r.id,
        slug: r.slug,
        title: r.title,
        priceLabel: formatNaira(Number(r.price)) + PRICE_SUFFIX[r.listing_type],
        lat: r.latitude,
        lng: r.longitude,
        image: r.images[0],
      })),
    [rows],
  );

  const userLocation = useMemo(
    () => (draft.lat !== "" && draft.lng !== "" ? { lat: Number(draft.lat), lng: Number(draft.lng) } : null),
    [draft.lat, draft.lng],
  );

  const patch = (p: Partial<Draft>) => setDraft((d) => ({ ...d, ...p }));
  const reset = () => setDraft((d) => ({ ...EMPTY, view: d.view }));

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      toast.error("Your browser doesn't support location search.");
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        patch({
          lat: pos.coords.latitude.toFixed(5),
          lng: pos.coords.longitude.toFixed(5),
          radiusKm: draft.radiusKm || "10",
        });
        setLocating(false);
      },
      () => {
        toast.error("We couldn't get your location. Please allow location access and try again.");
        setLocating(false);
      },
      { timeout: 10000 },
    );
  };

  const activeCount = (
    ["q", "listing", "category", "minPrice", "maxPrice", "beds", "baths", "minSize", "maxSize"] as const
  ).filter((k) => draft[k] !== "").length + (userLocation ? 1 : 0);

  const filtersUi = (
    <SearchFilters
      value={draft}
      onChange={patch}
      onReset={reset}
      onUseLocation={useMyLocation}
      locating={locating}
    />
  );

  return (
    <>
      <title>{`${HEADING[draft.listing] ?? "Properties in Nigeria"} | PrimeNest`}</title>
      <meta
        name="description"
        content="Search verified properties for sale, rent and shortlet across Nigeria. Filter by location, price, bedrooms and size, or explore on the map."
      />

      <section className={styles.banner}>
        <div className={styles.bannerInner}>
          <span className={styles.kicker}>Verified listings</span>
          <h1>{HEADING[draft.listing] ?? CATEGORY_HEADING[draft.category] ?? "All properties in Nigeria"}</h1>
        </div>
      </section>

      <div className={styles.layout}>
        <aside className={styles.sidebar}>{filtersUi}</aside>

        <div className={styles.results}>
          <div className={styles.toolbar}>
            <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
              <SheetTrigger asChild>
                <Button variant="outline" className={styles.filterButton}>
                  <SlidersHorizontal size={16} />
                  Filters
                  {activeCount > 0 && <span className={styles.badge}>{activeCount}</span>}
                </Button>
              </SheetTrigger>
              <SheetContent side="left" className={styles.sheet}>
                <SheetTitle className={styles.srOnly}>Filters</SheetTitle>
                <div className={styles.sheetBody}>{filtersUi}</div>
                <Button size="lg" className={styles.applyButton} onClick={() => setSheetOpen(false)}>
                  Show results
                </Button>
              </SheetContent>
            </Sheet>

            <p className={styles.count} aria-live="polite">
              {isLoading ? "Searching…" : `${rows.length}${hasNextPage ? "+" : ""} ${rows.length === 1 ? "property" : "properties"}`}
            </p>

            <div className={styles.sort}>
              <Select value={draft.sort} onValueChange={(v) => patch({ sort: v as Filters["sort"] })}>
                <SelectTrigger aria-label="Sort properties">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="newest">Newest</SelectItem>
                  <SelectItem value="price_asc">Price: low to high</SelectItem>
                  <SelectItem value="price_desc">Price: high to low</SelectItem>
                  <SelectItem value="popular">Most popular</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className={styles.views} role="group" aria-label="Result view">
              {(
                [
                  ["grid", LayoutGrid, "Grid view"],
                  ["list", List, "List view"],
                  ["map", MapIcon, "Map view"],
                ] as const
              ).map(([v, Icon, label]) => (
                <button
                  key={v}
                  type="button"
                  aria-label={label}
                  aria-pressed={draft.view === v}
                  className={`${styles.viewBtn} ${draft.view === v ? styles.viewActive : ""}`}
                  onClick={() => patch({ view: v })}
                >
                  <Icon size={18} />
                </button>
              ))}
            </div>
          </div>

          {isError ? (
            <div className={styles.state}>
              <h2>We couldn't load properties</h2>
              <p>Please check your connection and try again.</p>
              <Button onClick={() => refetch()}>Try again</Button>
            </div>
          ) : isLoading ? (
            <div className={styles.grid}>
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className={styles.skeleton} aria-hidden />
              ))}
            </div>
          ) : rows.length === 0 ? (
            <div className={styles.state}>
              <SearchX size={40} />
              <h2>No properties match your search</h2>
              <p>Try widening the price range, removing a filter, or searching a nearby area.</p>
              <Button variant="outline" onClick={reset}>
                Clear all filters
              </Button>
              <Button asChild>
                <Link to={requestLink(draft)}>Tell us what you're looking for</Link>
              </Button>
            </div>
          ) : draft.view === "map" ? (
            <div className={styles.mapWrap}>
              <PropertyMap
                markers={markers}
                userLocation={userLocation}
                onSelect={(slug) => navigate(`/property/${slug}`)}
                className={styles.map}
              />
            </div>
          ) : (
            <>
              <div
                className={`${draft.view === "list" ? styles.list : styles.grid} ${isFetching && !isFetchingNextPage ? styles.dim : ""}`}
              >
                {cards.map((p) => (
                  <PropertyCard key={p.id} property={p} layout={draft.view === "list" ? "list" : "grid"} />
                ))}
              </div>
              {hasNextPage && (
                <div className={styles.more}>
                  <Button variant="outline" size="lg" shape="pill" onClick={() => fetchNextPage()} disabled={isFetchingNextPage}>
                    {isFetchingNextPage ? "Loading…" : "Load more properties"}
                  </Button>
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </>
  );
}

