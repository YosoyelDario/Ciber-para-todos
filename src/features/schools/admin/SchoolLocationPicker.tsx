import { useEffect } from 'react';
import { CircleMarker, MapContainer, TileLayer, useMap, useMapEvents } from 'react-leaflet';
import { HOME, leafletTiles } from '@/features/schools/maps/mapConfig';

type Props = { lat: string; lng: string; onChange: (lat: string, lng: string) => void };
function Selection({
  point,
  onChange,
}: {
  point: [number, number] | null;
  onChange: Props['onChange'];
}) {
  const map = useMap();
  useMapEvents({
    click(event) {
      onChange(event.latlng.lat.toFixed(6), event.latlng.lng.toFixed(6));
    },
  });
  const lat = point?.[0],
    lng = point?.[1];
  useEffect(() => {
    if (lat !== undefined && lng !== undefined)
      map.setView([lat, lng], Math.max(map.getZoom(), 15), { animate: false });
  }, [map, lat, lng]);
  useEffect(() => {
    const timer = setTimeout(() => map.invalidateSize(), 100);
    return () => clearTimeout(timer);
  }, [map]);
  return point ? (
    <CircleMarker
      center={point}
      radius={9}
      pathOptions={{ color: '#23588e', fillColor: '#ac5052', fillOpacity: 1, weight: 3 }}
    />
  ) : null;
}
export default function SchoolLocationPicker({ lat, lng, onChange }: Props) {
  const latitude = Number(lat.replace(',', '.')),
    longitude = Number(lng.replace(',', '.'));
  const point: [number, number] | null =
    lat.trim() &&
    lng.trim() &&
    Number.isFinite(latitude) &&
    Math.abs(latitude) <= 90 &&
    Number.isFinite(longitude) &&
    Math.abs(longitude) <= 180
      ? [latitude, longitude]
      : null;
  const tiles = leafletTiles(false);
  return (
    <div
      className="overflow-hidden rounded-card border border-line/25"
      aria-label="Seleccionar ubicación del colegio"
    >
      <MapContainer
        center={point || HOME}
        zoom={point ? 14 : 6}
        scrollWheelZoom={false}
        className="h-[240px] w-full"
      >
        <TileLayer url={tiles.url} attribution={tiles.attribution} maxZoom={19} />
        <Selection point={point} onChange={onChange} />
      </MapContainer>
    </div>
  );
}
