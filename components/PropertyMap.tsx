import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import styles from "./PropertyMap.module.css";

export type MapMarker = {
  id: string;
  slug: string;
  title: string;
  priceLabel: string;
  lat: number;
  lng: number;
  image?: string;
};

type Props = {
  markers: MapMarker[];
  /** When set, a marker is highlighted and the map centres on it (detail page). */
  focusId?: string;
  /** Extra points to show, e.g. nearby facilities. */
  extras?: { id: string; name: string; kind: string; lat: number; lng: number }[];
  userLocation?: { lat: number; lng: number } | null;
  onSelect?: (slug: string) => void;
  className?: string;
  zoom?: number;
};

const escapeHtml = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] as string);

const pinIcon = (active: boolean) =>
  L.divIcon({
    className: styles.pinWrap,
    html: `<span class="${styles.pin} ${active ? styles.pinActive : ""}"></span>`,
    iconSize: [30, 38],
    iconAnchor: [15, 36],
    popupAnchor: [0, -32],
  });

const dotIcon = (kind: string) =>
  L.divIcon({
    className: styles.pinWrap,
    html: `<span class="${styles.dot} ${styles[`dot_${kind}`] ?? ""}"></span>`,
    iconSize: [14, 14],
    iconAnchor: [7, 7],
  });

export const PropertyMap = ({
  markers,
  focusId,
  extras = [],
  userLocation,
  onSelect,
  className,
  zoom = 14,
}: Props) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const layerRef = useRef<L.LayerGroup | null>(null);
  const onSelectRef = useRef(onSelect);
  onSelectRef.current = onSelect;

  // create the map once
  useEffect(() => {
    if (!hostRef.current || mapRef.current) return;
    const map = L.map(hostRef.current, {
      zoomControl: true,
      scrollWheelZoom: false,
      attributionControl: true,
    }).setView([9.0765, 7.3986], 6);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);
    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(hostRef.current);
    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  // redraw markers whenever the data changes
  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;
    if (!map || !layer) return;
    layer.clearLayers();
    const points: L.LatLngExpression[] = [];

    markers.forEach((m) => {
      const marker = L.marker([m.lat, m.lng], { icon: pinIcon(m.id === focusId) }).addTo(layer);
      if (onSelectRef.current && markers.length > 1) {
        const html = `
          <div class="${styles.popup}">
            ${m.image ? `<img src="${escapeHtml(m.image)}" alt="" />` : ""}
            <strong>${escapeHtml(m.priceLabel)}</strong>
            <span>${escapeHtml(m.title)}</span>
            <button type="button" data-slug="${escapeHtml(m.slug)}">View details</button>
          </div>`;
        marker.bindPopup(html, { minWidth: 190, maxWidth: 230 });
        marker.on("popupopen", (e) => {
          const btn = e.popup.getElement()?.querySelector<HTMLButtonElement>("button[data-slug]");
          btn?.addEventListener("click", () => onSelectRef.current?.(m.slug));
        });
      }
      points.push([m.lat, m.lng]);
    });

    extras.forEach((x) => {
      const marker = L.marker([x.lat, x.lng], { icon: dotIcon(x.kind) }).addTo(layer);
      marker.bindTooltip(escapeHtml(x.name), { direction: "top" });
    });

    if (userLocation) {
      L.circleMarker([userLocation.lat, userLocation.lng], {
        radius: 8,
        color: "#2a5fa8",
        fillColor: "#2a5fa8",
        fillOpacity: 0.9,
      })
        .bindTooltip("You are here")
        .addTo(layer);
      points.push([userLocation.lat, userLocation.lng]);
    }

    if (points.length === 1) {
      map.setView(points[0], zoom);
    } else if (points.length > 1) {
      map.fitBounds(L.latLngBounds(points), { padding: [40, 40], maxZoom: 15 });
    }
  }, [markers, focusId, extras, userLocation, zoom]);

  return <div ref={hostRef} className={`${styles.map} ${className ?? ""}`} />;
};

