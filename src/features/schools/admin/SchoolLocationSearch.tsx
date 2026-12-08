import { useEffect, useRef, useState } from 'react';
import { MapPin, Search } from 'lucide-react';
import { api } from '@/services/GoogleDriveProvider';

export type SchoolLocation = {
  rbd: string;
  name: string;
  place: string;
  address: string;
  lat: number;
  lng: number;
};
type SearchResult = { results: SchoolLocation[]; exact: SchoolLocation | null };

export default function SchoolLocationSearch({
  onSelect,
}: {
  onSelect: (school: SchoolLocation) => void;
}) {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<SchoolLocation[]>([]);
  const [status, setStatus] = useState('');
  const select = useRef(onSelect);
  select.current = onSelect;
  useEffect(() => {
    if (query.trim().length < 3) return;
    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setStatus('Buscando en el directorio…');
      try {
        const data = await api<SearchResult>(
          '/admin/schools/locations?q=' + encodeURIComponent(query),
          { signal: controller.signal },
        );
        if (controller.signal.aborted) return;
        if (data.exact) {
          select.current(data.exact);
          setStatus('Ubicación seleccionada: ' + data.exact.name + ', ' + data.exact.place + '.');
        } else {
          setResults(data.results);
          setStatus(
            data.results.length
              ? 'Elige el establecimiento para marcarlo en el mapa.'
              : 'Sin coincidencias. Prueba con la comuna o marca el punto en el mapa.',
          );
        }
      } catch {
        if (!controller.signal.aborted)
          setStatus('No se pudo consultar el directorio. Puedes marcar el punto en el mapa.');
      }
    }, 230);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);
  return (
    <div className="rounded-card border border-line/25 p-4">
      <label className="block font-medium" htmlFor="buscar-ubicacion">
        <Search size={17} className="mr-2 inline" aria-hidden="true" />
        Buscar ubicación del colegio
      </label>
      <input
        id="buscar-ubicacion"
        type="search"
        maxLength={200}
        autoComplete="off"
        className="cpt-input mt-2"
        placeholder="Nombre del colegio, calle y número o RBD"
        value={query}
        onChange={(event) => {
          setQuery(event.target.value);
          setResults([]);
          setStatus('');
        }}
      />
      <p className="mt-2 text-sm text-fg2">
        Directorio de establecimientos del Mineduc. Agrega la comuna si hay colegios con nombres
        parecidos.
      </p>
      <p aria-live="polite" className="mt-1 text-sm">
        {status}
      </p>
      {results.length > 0 && (
        <ul
          aria-label="Ubicaciones encontradas"
          className="mt-2 max-h-56 divide-y divide-line/20 overflow-y-auto"
        >
          {results.map((school) => (
            <li key={school.rbd}>
              <button
                type="button"
                className="flex w-full items-center gap-2 rounded-ui px-2 py-3 text-left hover:bg-glass/10"
                onClick={() => {
                  select.current(school);
                  setResults([]);
                  setStatus('Ubicación seleccionada: ' + school.name + ', ' + school.place + '.');
                }}
              >
                <MapPin size={16} aria-hidden="true" />
                <span>
                  <strong className="block">{school.name}</strong>
                  <span className="text-sm text-fg2">
                    {[school.address, school.place].filter(Boolean).join(', ')}
                  </span>
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
