import { useEffect, useMemo, useState } from 'react';
import type { Colegio } from '@/features/schools/schoolTypes';
import { MapPin, ArrowUpRight, X } from 'lucide-react';
import { useSchools } from '@/features/schools/SchoolProvider';
import { driveButton, useDrive } from '@/services/GoogleDriveProvider';
import SchoolManager from './admin/SchoolManager';
import SectionHeader from '../../components/ui/SectionHeader';
import SchoolList from './SchoolList';
import { SchoolCover } from './SchoolPhotoGallery';
import SchoolDriveAlbum from './SchoolDriveAlbum';
import LeafletSchoolMap from './maps/LeafletSchoolMap';
import GoogleSchoolMap from './maps/GoogleSchoolMap';

type Provider = 'leaflet' | 'google';
const PROVIDERS: { id: Provider; label: string }[] = [
  { id: 'leaflet', label: 'Leaflet' },
  { id: 'google', label: 'Google Maps' },
];
const datesOf = (school: Colegio) =>
  [school.visitedAt, ...(school.otherVisits || [])]
    .filter((date): date is string => Boolean(date))
    .sort();

export default function SchoolSection({ dark }: { dark: boolean }) {
  const { schools, loading, ready, error, warning, refresh } = useSchools();
  const [year, setYear] = useState('');
  const years = useMemo(
    () =>
      [
        ...new Set(schools.flatMap((school) => datesOf(school).map((date) => date.slice(0, 4)))),
      ].sort(),
    [schools],
  );
  const colegios = useMemo(
    () =>
      !year
        ? schools
        : schools.filter((school) => {
            const dates = datesOf(school);
            return year === 'sin-fecha'
              ? !dates.length
              : dates.some((date) => date.startsWith(year + '-'));
          }),
    [schools, year],
  );
  const { account } = useDrive();
  const [manage, setManage] = useState(false);
  const [activeKey, setActiveKey] = useState<string | null>(null);
  const index = colegios.findIndex((school) => school.key === activeKey);
  const active = index < 0 ? null : index;
  const setActive = (index: number | null) =>
    setActiveKey(index === null ? null : colegios[index]?.key || null);
  const [provider, setProvider] = useState<Provider>(() => {
    try {
      return localStorage.getItem('cpt-map') === 'google' ? 'google' : 'leaflet';
    } catch {
      return 'leaflet';
    }
  });
  const choose = (p: Provider) => {
    setProvider(p);
    try {
      localStorage.setItem('cpt-map', p);
    } catch {
      /* sin almacenamiento */
    }
  };
  const school = active === null ? null : colegios[active];

  // Escape cierra el detalle
  useEffect(() => {
    if (active === null) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setActive(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [active]);

  return (
    <section
      id="colegios"
      aria-labelledby="colegios-titulo"
      className="mx-auto max-w-[1200px] px-6 pt-20"
    >
      <SectionHeader
        id="colegios-titulo"
        title="Colegios visitados"
        text="Selecciona un colegio en la lista para ubicarlo en el mapa, o toca un marcador para encontrarlo en la lista."
      />
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <label className="flex items-center gap-2 text-sm font-medium">
          Año de visita
          <select
            className="cpt-input !w-auto"
            value={year}
            onChange={(e) => {
              setYear(e.target.value);
              setActiveKey(null);
            }}
          >
            <option value="">Todos los años</option>
            {years.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
            <option value="sin-fecha">Sin fecha registrada</option>
          </select>
        </label>
        {account?.role === 'admin' && (
          <button className={driveButton} onClick={() => setManage(true)}>
            Gestionar colegios
          </button>
        )}
        <button className={driveButton} disabled={loading} onClick={() => void refresh()}>
          Actualizar listado
        </button>
      </div>
      {error && (
        <p role="alert" className="mt-4 text-sm text-fg2">
          {error}
        </p>
      )}
      {warning && (
        <p role="status" className="mt-4 text-sm text-fg2">
          {warning}
        </p>
      )}
      {!ready && loading && (
        <p role="status" className="mt-4 text-fg2">
          Cargando colegios…
        </p>
      )}
      {ready && colegios.length === 0 && (
        <p role="status" className="mt-6 rounded-card border border-line/20 p-5 text-fg2">
          {year
            ? year === 'sin-fecha'
              ? 'Todos los colegios tienen fecha registrada.'
              : `Todavía no hay visitas registradas en ${year}.`
            : 'Pronto compartiremos los colegios visitados y sus fotografías.'}
        </p>
      )}
      {manage && <SchoolManager onClose={() => setManage(false)} />}

      {/* Anuncia la selección a lectores de pantalla */}
      <p role="status" className="sr-only">
        {school ? `Colegio seleccionado: ${school.name}, ${school.place}.` : ''}
      </p>

      <div className="mt-12 grid items-start gap-10 lg:grid-cols-[21.25rem_1fr]">
        <SchoolList schools={colegios} activeIndex={active} onSelect={setActive} />

        {/* Device Mockup Frame: esquinas superiores 40px, base pegada al borde de la sección */}
        <div className="relative overflow-hidden rounded-t-large border border-b-0 border-line/20 bg-surface">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line/15 px-5 py-3">
            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 rounded-full border border-line/25 px-3 py-1.5 text-caption">
                <MapPin size={13} strokeWidth={1.5} aria-hidden="true" /> {colegios.length} colegios
              </span>
              {school && (
                <button
                  onClick={() => setActive(null)}
                  className="rounded-full border border-line/25 px-3 py-1.5 text-caption text-fg2 transition hover:bg-glass/10"
                >
                  Ver todo
                </button>
              )}
            </div>
            <div
              role="group"
              aria-label="Proveedor de mapa"
              className="flex rounded-full border border-line/25 p-0.5 text-caption"
            >
              {PROVIDERS.map((p) => (
                <button
                  key={p.id}
                  aria-pressed={provider === p.id}
                  onClick={() => choose(p.id)}
                  className={`rounded-full px-3 py-1.5 transition ${provider === p.id ? 'bg-cta text-cta-fg' : 'text-fg2 hover:text-fg'}`}
                >
                  {p.label}
                </button>
              ))}
            </div>
          </div>

          <div role="region" aria-label="Mapa de colegios visitados">
            {provider === 'leaflet' ? (
              <LeafletSchoolMap
                key="leaflet"
                schools={colegios}
                dark={dark}
                activeIndex={active}
                onMarkerClick={setActive}
              />
            ) : (
              <GoogleSchoolMap
                key="google"
                schools={colegios}
                dark={dark}
                activeIndex={active}
                onMarkerClick={setActive}
              />
            )}
          </div>

          {school && (
            <div
              key={school.key}
              className="absolute bottom-4 left-4 right-4 z-[1100] max-h-[45%] animate-fade-up overflow-y-auto rounded-card border border-line/20 bg-surface/95 p-4 md:max-h-[calc(100%-5rem)] md:bg-surface/85 md:p-5 backdrop-blur-sm md:right-auto md:w-[21.25rem]"
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="text-caption uppercase text-fg2">Colegio visitado</div>
                  <h3 className="mt-1 font-geist text-heading-sm font-medium">{school.name}</h3>
                </div>
                <button
                  onClick={() => setActive(null)}
                  aria-label="Cerrar detalle"
                  title="Cerrar (Esc)"
                  className="rounded-full border border-line/25 p-2 text-fg2 transition hover:bg-glass/10"
                >
                  <X size={14} strokeWidth={1.5} aria-hidden="true" />
                </button>
              </div>
              <div className="mt-2 flex items-center gap-1.5 text-fg2">
                <MapPin size={14} strokeWidth={1.5} aria-hidden="true" /> {school.place}
              </div>
              {school.address && <p className="mt-2 text-sm text-fg2">{school.address}</p>}
              <p className="mt-2 text-sm text-fg2">
                {datesOf(school).length
                  ? 'Visitas · ' +
                    datesOf(school)
                      .filter((date) => !year || date.startsWith(year))
                      .map((date) => new Date(date + 'T12:00:00').toLocaleDateString('es-CL'))
                      .join(' · ')
                  : 'Fecha de visita por registrar'}
              </p>
              {school.description && (
                <p className="mt-3 whitespace-pre-line text-sm text-fg2">{school.description}</p>
              )}
              {school.website && (
                <a
                  className="mt-2 inline-block text-sm underline"
                  href={school.website}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Sitio web del colegio
                  <span className="sr-only"> (se abre en una pestaña nueva)</span>
                </a>
              )}
              {school.coverPhoto && <SchoolCover photo={school.coverPhoto} />}
              <div className="mt-1 text-caption tabular-nums text-fg2">
                {school.lat.toFixed(4)}, {school.lng.toFixed(4)}
              </div>
              <SchoolDriveAlbum
                key={school.key + year}
                school={school}
                year={/^\d{4}$/.test(year) ? year : undefined}
              />
              <a
                href={`https://www.openstreetmap.org/?mlat=${school.lat}&mlon=${school.lng}#map=14/${school.lat}/${school.lng}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-4 inline-flex items-center gap-1.5 rounded-full bg-cta px-4 py-2 text-sm text-cta-fg transition hover:opacity-90"
              >
                Abrir en OpenStreetMap
                <span className="sr-only"> (se abre en una pestaña nueva)</span>
                <ArrowUpRight size={14} strokeWidth={1.5} aria-hidden="true" />
              </a>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
