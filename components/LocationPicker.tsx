import { useEffect, useRef } from "react";
import L from "leaflet";
import "leaflet/dist/leaflet.css";
import styles from "./LocationPicker.module.css";

type Props = {
  lat: number | null;
  lng: number | null;
  onChange: (lat: number, lng: number) => void;
};

const ABUJA: [number, number] = [9.0765, 7.3986];

const pin = L.divIcon({
  className: styles.pinWrap,
  html: `<span class="${styles.pin}"></span>`,
  iconSize: [30, 38],
  iconAnchor: [15, 36],
});

/** Click the map or drag the pin to set the exact GPS position of a property. */
export const LocationPicker = ({ lat, lng, onChange }: Props) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const mapRef = useRef<L.Map | null>(null);
  const markerRef = useRef<L.Marker | null>(null);
  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  useEffect(() => {
    if (!hostRef.current || mapRef.current) return;
    const hasPoint = lat !== null && lng !== null;
    const map = L.map(hostRef.current, { scrollWheelZoom: false }).setView(hasPoint ? [lat, lng] : ABUJA, hasPoint ? 16 : 11);
    L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors',
    }).addTo(map);

    const place = (la: number, ln: number) => {
      if (!markerRef.current) {
        const m = L.marker([la, ln], { icon: pin, draggable: true }).addTo(map);
        m.on("dragend", () => {
          const p = m.getLatLng();
          onChangeRef.current(Number(p.lat.toFixed(6)), Number(p.lng.toFixed(6)));
        });
        markerRef.current = m;
      } else {
        markerRef.current.setLatLng([la, ln]);
      }
    };
    if (hasPoint) place(lat, lng);
    map.on("click", (e: L.LeafletMouseEvent) => {
      place(e.latlng.lat, e.latlng.lng);
      onChangeRef.current(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    });
    mapRef.current = map;

    const ro = new ResizeObserver(() => map.invalidateSize());
    ro.observe(hostRef.current);
    return () => {
      ro.disconnect();
      map.remove();
      mapRef.current = null;
      markerRef.current = null;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Follow the numbers when they are typed or filled from "use my location".
  useEffect(() => {
    const map = mapRef.current;
    if (!map || lat === null || lng === null || Number.isNaN(lat) || Number.isNaN(lng)) return;
    if (!markerRef.current) {
      const m = L.marker([lat, lng], { icon: pin, draggable: true }).addTo(map);
      m.on("dragend", () => {
        const p = m.getLatLng();
        onChangeRef.current(Number(p.lat.toFixed(6)), Number(p.lng.toFixed(6)));
      });
      markerRef.current = m;
    } else {
      const cur = markerRef.current.getLatLng();
      if (Math.abs(cur.lat - lat) < 1e-7 && Math.abs(cur.lng - lng) < 1e-7) return;
      markerRef.current.setLatLng([lat, lng]);
    }
    if (!map.getBounds().contains([lat, lng])) map.setView([lat, lng], 16);
  }, [lat, lng]);

  return <div ref={hostRef} className={styles.map} aria-label="Map: click or drag the pin to set the property location" />;
};

