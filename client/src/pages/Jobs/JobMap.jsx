import { useEffect, useMemo } from 'react';
import L from 'leaflet';
import { CircleMarker, MapContainer, Marker, Popup, TileLayer, useMap } from 'react-leaflet';
import 'leaflet/dist/leaflet.css';
import JobCard from './JobCard';
import { money } from './jobFormat';
import styles from './JobMap.module.css';

const toLatLng = (job) => {
  const [lng, lat] = job.pickup.location.coordinates;
  return [lat, lng];
};

/** Zooms to fit every job (and the search origin) whenever the results change. */
function FitBounds({ points }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 1) map.setView(points[0], 14);
    else if (points.length > 1) map.fitBounds(points, { padding: [40, 40], maxZoom: 15 });
  }, [map, points]);
  return null;
}

/** Price pins at each pickup location; popups show a mini job card. Loaded lazily (Leaflet is big). */
export default function JobMap({ jobs, origin, originLabel, linkState }) {
  const markers = useMemo(
    () =>
      jobs.map((job) => ({
        job,
        position: toLatLng(job),
        icon: L.divIcon({
          className: styles.pinWrap,
          html: `<span class="${styles.pin}">${money(job.budgetPerHelper)}</span>`,
          iconSize: null,
          iconAnchor: [28, 36],
          popupAnchor: [0, -32],
        }),
      })),
    [jobs],
  );
  const points = useMemo(
    () => [[origin.lat, origin.lng], ...markers.map((m) => m.position)],
    [markers, origin],
  );

  return (
    <div className={styles.wrap}>
      <MapContainer
        center={[origin.lat, origin.lng]}
        zoom={14}
        scrollWheelZoom={false}
        className={styles.map}
      >
        <TileLayer
          attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        <CircleMarker
          center={[origin.lat, origin.lng]}
          radius={8}
          pathOptions={{ className: styles.origin }}
        >
          <Popup>{originLabel}</Popup>
        </CircleMarker>
        {markers.map(({ job, position, icon }) => (
          <Marker
            key={job.id}
            position={position}
            icon={icon}
            title={`${job.title}, ${money(job.budgetPerHelper)} per helper`}
            alt={`${job.title}, ${money(job.budgetPerHelper)} per helper`}
          >
            <Popup minWidth={240} maxWidth={300}>
              <div className={styles.popup}>
                <JobCard job={job} linkState={linkState} compact />
              </div>
            </Popup>
          </Marker>
        ))}
        <FitBounds points={points} />
      </MapContainer>
    </div>
  );
}
