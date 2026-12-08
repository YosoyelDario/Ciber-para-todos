import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Plus,
  Pencil,
  FolderOpen,
  RefreshCw,
  RotateCcw,
  Trash2,
  Download,
  Search,
  Table2,
} from 'lucide-react';
import type { Colegio } from '@/features/schools/schoolTypes';
import { api, driveButton, useDrive } from '@/services/GoogleDriveProvider';
import { notifySchoolsChanged } from '@/features/schools/SchoolProvider';
import Modal from '../../../components/ui/Modal';
import SchoolLocationPicker from './SchoolLocationPicker';
import SchoolLocationSearch from './SchoolLocationSearch';
import FileUpload from '../../files/FileUpload';

export type AdminSchool = Colegio & {
  contact?: string;
  active: boolean;
  folderId: string;
  folderUrl: string;
  updatedAt: string;
  issue: string;
};
type Pending = { folderId: string; name: string; folderUrl: string; issue: string };
type Catalog = {
  schools: AdminSchool[];
  pending: Pending[];
  locationIssues?: string[];
  folderUrl: string;
  sheetUrl?: string;
  source?: 'google-sheets' | 'drive';
  syncedAt: string | null;
  syncError: string;
};
type Form = {
  name: string;
  place: string;
  address: string;
  lat: string;
  lng: string;
  description: string;
  website: string;
  visitedAt: string;
  contact: string;
  otherVisits: string[];
};
const emptyForm: Form = {
  name: '',
  place: '',
  address: '',
  lat: '',
  lng: '',
  description: '',
  website: '',
  visitedAt: '',
  contact: '',
  otherVisits: [],
};
const emptyCatalog: Catalog = {
  schools: [],
  pending: [],
  folderUrl: '',
  syncedAt: null,
  syncError: '',
};
function downloadTemplate() {
  const content = {
    version: 1,
    name: '',
    place: '',
    address: '',
    lat: null,
    lng: null,
    visitedAt: '',
    description: '',
    website: '',
    active: true,
  };
  const url = URL.createObjectURL(
    new Blob([JSON.stringify(content, null, 2) + '\n'], { type: 'application/json' }),
  );
  const link = document.createElement('a');
  link.href = url;
  link.download = 'colegio.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function SchoolManager({ onClose }: { onClose: () => void }) {
  const { account, write, refresh } = useDrive();
  const [catalog, setCatalog] = useState<Catalog>(emptyCatalog);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [search, setSearch] = useState('');
  const [showArchived, setShowArchived] = useState(false);
  const [editing, setEditing] = useState<AdminSchool | Pending | 'new' | null>(null);
  const [confirm, setConfirm] = useState<AdminSchool | null>(null);
  const [form, setForm] = useState<Form>(emptyForm);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      setCatalog(await api<Catalog>('/admin/schools'));
      setError('');
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);
  useEffect(() => {
    if (account?.role === 'admin') void load();
  }, [account?.role, load]);
  if (account?.role !== 'admin') return null;
  const sheetsEnabled = catalog.source === 'google-sheets' || Boolean(catalog.sheetUrl);

  const start = (school: AdminSchool | Pending | 'new') => {
    setEditing(school);
    setConfirm(null);
    setError('');
    setMessage('');
    if (school === 'new' || !('key' in school)) {
      setForm({ ...emptyForm, name: school === 'new' ? '' : school.name });
    } else {
      setForm({
        name: school.name,
        place: school.place,
        address: school.address || '',
        lat: String(school.lat),
        lng: String(school.lng),
        contact: school.contact || '',
        visitedAt: school.visitedAt || '',
        otherVisits: school.otherVisits || [],
        description: school.description || '',
        website: school.website || '',
      });
    }
  };
  const mutate = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
      setEditing(null);
      setConfirm(null);
      await load();
      await refresh();
      notifySchoolsChanged();
      setMessage(success);
    } catch (error) {
      setError((error as Error).message);
    } finally {
      setBusy(false);
    }
  };
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const lat = Number(form.lat.replace(',', '.')),
      lng = Number(form.lng.replace(',', '.'));
    const hasPoint = Boolean(form.lat.trim() || form.lng.trim());
    if (
      hasPoint &&
      (!form.lat.trim() ||
        !form.lng.trim() ||
        !Number.isFinite(lat) ||
        Math.abs(lat) > 90 ||
        !Number.isFinite(lng) ||
        Math.abs(lng) > 180)
    ) {
      setError('Selecciona una ubicación en el mapa o indica coordenadas válidas.');
      return;
    }
    const existing = editing && editing !== 'new' && 'key' in editing ? editing : null;
    const body = {
      ...form,
      lat: hasPoint ? lat : null,
      lng: hasPoint ? lng : null,
      otherVisits: form.otherVisits.filter(Boolean),
      active: existing?.active ?? true,
      ...(existing
        ? { updatedAt: existing.updatedAt }
        : editing && editing !== 'new'
          ? { folderId: editing.folderId }
          : {}),
    };
    void mutate(
      () =>
        write(
          existing ? `/admin/schools/${existing.key}` : '/admin/schools',
          body,
          existing ? 'PUT' : 'POST',
        ),
      existing
        ? 'Datos actualizados en la página y en Drive.'
        : 'Colegio añadido. Su carpeta y ficha están listas en Drive.',
    );
  };
  const change = (field: Exclude<keyof Form, 'otherVisits'>, value: string) =>
    setForm((previous) => ({
      ...previous,
      ...(['place', 'address'].includes(field) ? { lat: '', lng: '' } : {}),
      [field]: value,
    }));
  const matches = catalog.schools.filter(
    (school) =>
      school.active !== showArchived &&
      `${school.name} ${school.place}`
        .toLocaleLowerCase('es')
        .includes(search.toLocaleLowerCase('es')),
  );
  const title = confirm
    ? 'Quitar colegio de la página'
    : editing
      ? editing !== 'new' && 'key' in editing
        ? 'Editar colegio'
        : 'Añadir colegio'
      : 'Gestionar colegios';

  return (
    <Modal
      title={title}
      onClose={() => {
        if (!busy) onClose();
      }}
      wide
    >
      {error && (
        <p role="alert" className="mb-4 rounded-card border border-line/30 bg-glass/10 p-4 text-sm">
          {error}
        </p>
      )}
      {message && (
        <p role="status" className="mb-4 rounded-card border border-line/30 p-4 text-sm">
          {message}
        </p>
      )}
      {confirm ? (
        <div className="max-w-[65ch] space-y-5">
          <p>
            Se quitará <strong>{confirm.name}</strong> del listado público, del mapa y de los
            destinos de subida.
          </p>
          <p className="text-fg2">
            Su carpeta, ficha y fotografías se conservarán en Drive. Podrás recuperarlo desde
            «Colegios retirados».
          </p>
          <div className="flex flex-wrap gap-3">
            <button
              className={driveButton}
              disabled={busy}
              onClick={() =>
                void mutate(
                  () =>
                    write(
                      `/admin/schools/${confirm.key}`,
                      { updatedAt: confirm.updatedAt },
                      'DELETE',
                    ),
                  'Colegio retirado de la página. Sus archivos se conservan en Drive.',
                )
              }
            >
              <Trash2 size={16} aria-hidden="true" />
              {busy ? 'Quitando…' : 'Confirmar retiro'}
            </button>
            <button className={driveButton} disabled={busy} onClick={() => setConfirm(null)}>
              Cancelar
            </button>
          </div>
        </div>
      ) : editing ? (
        <form onSubmit={submit} className="space-y-5">
          <fieldset disabled={busy}>
            <SchoolLocationSearch
              onSelect={(location) =>
                setForm((previous) => ({
                  ...previous,
                  name: editing === 'new' ? location.name : previous.name || location.name,
                  place: location.place,
                  address: location.address,
                  lat: String(location.lat),
                  lng: String(location.lng),
                }))
              }
            />
          </fieldset>
          <fieldset disabled={busy} className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm">
              Nombre del colegio
              <input
                autoFocus
                required
                maxLength={160}
                className="cpt-input mt-2"
                value={form.name}
                onChange={(e) => change('name', e.target.value)}
              />
            </label>
            <label className="block text-sm">
              Comuna o ciudad
              <input
                required={Boolean(form.lat)}
                maxLength={120}
                className="cpt-input mt-2"
                value={form.place}
                onChange={(e) => change('place', e.target.value)}
              />
            </label>
            <label className="block text-sm sm:col-span-2">
              Dirección
              <input
                maxLength={250}
                className="cpt-input mt-2"
                value={form.address}
                onChange={(e) => change('address', e.target.value)}
              />
            </label>
            <label className="block text-sm">
              Fecha de visita
              <input
                type="date"
                className="cpt-input mt-2"
                value={form.visitedAt}
                onChange={(e) => change('visitedAt', e.target.value)}
              />
            </label>
            <div className="text-sm">
              <button
                type="button"
                className={driveButton}
                onClick={() =>
                  setForm((prev) => ({ ...prev, otherVisits: [...prev.otherVisits, ''] }))
                }
              >
                Añadir otra visita
              </button>
              {form.otherVisits.map((date, index) => (
                <div key={index} className="mt-2 flex items-center gap-2">
                  <input
                    aria-label={`Otra fecha de visita ${index + 1}`}
                    type="date"
                    className="cpt-input"
                    value={date}
                    onChange={(e) => {
                      const value = e.target.value;
                      setForm((prev) => ({
                        ...prev,
                        otherVisits: prev.otherVisits.map((item, i) =>
                          i === index ? value : item,
                        ),
                      }));
                    }}
                  />
                  <button
                    type="button"
                    aria-label={`Quitar fecha ${index + 1}`}
                    className={driveButton}
                    onClick={() =>
                      setForm((prev) => ({
                        ...prev,
                        otherVisits: prev.otherVisits.filter((_, i) => i !== index),
                      }))
                    }
                  >
                    <Trash2 size={16} />
                  </button>
                </div>
              ))}
            </div>
            <label className="block text-sm">
              Sitio web
              <input
                type="url"
                placeholder="https://"
                maxLength={500}
                className="cpt-input mt-2"
                value={form.website}
                onChange={(e) => change('website', e.target.value)}
              />
            </label>
            <label className="block text-sm">
              Contacto del colegio (opcional, para administración)
              <input
                maxLength={250}
                className="cpt-input mt-2"
                value={form.contact}
                onChange={(e) => change('contact', e.target.value)}
              />
            </label>
            <label className="block text-sm sm:col-span-2">
              Descripción de la visita
              <textarea
                rows={3}
                maxLength={2000}
                className="cpt-input mt-2 resize-y"
                value={form.description}
                onChange={(e) => change('description', e.target.value)}
              />
            </label>
            <details className="sm:col-span-2">
              <summary className="cursor-pointer text-sm">Ajustar coordenadas manualmente</summary>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="block text-sm">
                  Latitud
                  <input
                    inputMode="decimal"
                    className="cpt-input mt-2"
                    value={form.lat}
                    onChange={(e) => change('lat', e.target.value)}
                  />
                </label>
                <label className="block text-sm">
                  Longitud
                  <input
                    inputMode="decimal"
                    className="cpt-input mt-2"
                    value={form.lng}
                    onChange={(e) => change('lng', e.target.value)}
                  />
                </label>
              </div>
            </details>
          </fieldset>
          <div className={busy ? 'pointer-events-none opacity-60' : ''}>
            <p className="mb-2 text-sm text-fg2">
              También puedes pulsar el mapa para ajustar el punto de la visita.
            </p>
            <SchoolLocationPicker
              lat={form.lat}
              lng={form.lng}
              onChange={(lat, lng) => setForm((previous) => ({ ...previous, lat, lng }))}
            />
          </div>
          <p className="text-sm text-fg2">
            {sheetsEnabled
              ? editing === 'new'
                ? 'Se añadirá el colegio a la planilla y se creará su carpeta de fotografías en Drive.'
                : 'Los cambios también se guardarán en Google Sheets. Las fotografías se mantienen.'
              : editing === 'new'
                ? 'Se creará una carpeta dentro de Colegios con un archivo colegio.json para guardar estos datos.'
                : 'La ficha de datos se guardará en la carpeta del colegio. Las fotografías se mantienen.'}
          </p>
          <div className="flex flex-wrap gap-3">
            <button className={driveButton + ' bg-cta text-cta-fg'} disabled={busy} type="submit">
              {busy ? 'Guardando en Drive…' : 'Guardar colegio'}
            </button>
            <button
              className={driveButton}
              disabled={busy}
              type="button"
              onClick={() => {
                setEditing(null);
                setError('');
              }}
            >
              Cancelar
            </button>
          </div>
        </form>
      ) : (
        <div className="space-y-6">
          <div className="flex flex-wrap gap-3">
            <button
              className={driveButton + ' bg-cta text-cta-fg'}
              disabled={busy}
              onClick={() => start('new')}
            >
              <Plus size={17} aria-hidden="true" />
              Añadir colegio
            </button>
            {catalog.sheetUrl && (
              <a
                className={driveButton}
                href={catalog.sheetUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <Table2 size={16} aria-hidden="true" />
                Abrir planilla de colegios
                <span className="sr-only"> (se abre en una pestaña nueva)</span>
              </a>
            )}
            <button
              className={driveButton}
              disabled={busy}
              onClick={() =>
                void mutate(
                  async () => {
                    await write('/admin/schools/sync', {});
                  },
                  sheetsEnabled
                    ? 'Listado actualizado desde Google Sheets.'
                    : 'Listado actualizado desde Drive.',
                )
              }
            >
              <RefreshCw size={16} className={busy ? 'animate-spin' : ''} aria-hidden="true" />
              {busy
                ? 'Sincronizando…'
                : sheetsEnabled
                  ? 'Actualizar desde Google Sheets'
                  : 'Sincronizar con Drive'}
            </button>
            {catalog.folderUrl && (
              <a
                className={driveButton}
                href={catalog.folderUrl}
                target="_blank"
                rel="noopener noreferrer"
              >
                <FolderOpen size={16} aria-hidden="true" />
                Carpeta Colegios<span className="sr-only"> (se abre en una pestaña nueva)</span>
              </a>
            )}
          </div>
          <details className="rounded-card border border-line/20 p-4 text-sm">
            <summary className="cursor-pointer font-medium">
              {sheetsEnabled
                ? 'Cómo gestionar los colegios con Google Sheets y Drive'
                : 'Cómo añadir un colegio directamente en Drive'}
            </summary>
            {sheetsEnabled ? (
              <>
                <p className="mt-3 max-w-[80ch] text-fg2">
                  Añade una fila con el nombre del colegio y su comuna. Puedes precisar la calle y
                  el número. Al sincronizar, CiberEduca completa la ubicación si encuentra una
                  coincidencia única. Marca «Visible» para publicarlo.
                </p>
                <p className="mt-3 max-w-[80ch] text-fg2">
                  Registra la fecha de cada visita para que el colegio aparezca al filtrar por año.
                  En Drive, guarda las fotos en la carpeta del colegio, dentro de Fotos y del año
                  correspondiente. Si creas un colegio desde Drive, pulsa «Actualizar desde Google
                  Sheets» y después «Completar datos».
                </p>
              </>
            ) : (
              <>
                <p className="mt-3 max-w-[80ch] text-fg2">
                  Crea una carpeta dentro de Colegios, pulsa «Sincronizar con Drive» y después
                  «Completar datos». También puedes subir una ficha colegio.json y sincronizar.
                </p>
                <button className={driveButton + ' mt-3'} onClick={downloadTemplate}>
                  <Download size={16} aria-hidden="true" />
                  Descargar plantilla de datos
                </button>
              </>
            )}
          </details>
          {(catalog.syncError || catalog.syncedAt) && (
            <p className="text-sm text-fg2" role="status">
              {catalog.syncError ||
                `Última sincronización: ${new Date(catalog.syncedAt!).toLocaleString('es-CL')}`}
            </p>
          )}
          {Boolean(catalog.locationIssues?.length) && (
            <ul aria-label="Ubicaciones pendientes" className="list-disc pl-5 text-sm">
              {catalog.locationIssues!.map((issue) => (
                <li key={issue}>{issue}</li>
              ))}
            </ul>
          )}
          {catalog.pending.length > 0 && (
            <section
              aria-labelledby="colegios-pendientes"
              className="rounded-card border border-line/30 p-4"
            >
              <h3 id="colegios-pendientes" className="font-geist text-lg font-medium">
                Carpetas de Drive por completar ({catalog.pending.length})
              </h3>
              <ul className="mt-3 divide-y divide-line/15">
                {catalog.pending.map((item) => (
                  <li
                    key={item.folderId}
                    className="flex flex-wrap items-center justify-between gap-3 py-3"
                  >
                    <div className="min-w-0 flex-1">
                      <p className="break-words font-medium">{item.name}</p>
                      <p className="mt-1 text-sm text-fg2">{item.issue}</p>
                    </div>
                    <button className={driveButton} disabled={busy} onClick={() => start(item)}>
                      Completar datos
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap gap-2" role="group" aria-label="Estado de los colegios">
              <button
                className={driveButton + (!showArchived ? ' bg-glass/10' : '')}
                aria-pressed={!showArchived}
                onClick={() => setShowArchived(false)}
              >
                Publicados ({catalog.schools.filter((s) => s.active).length})
              </button>
              <button
                className={driveButton + (showArchived ? ' bg-glass/10' : '')}
                aria-pressed={showArchived}
                onClick={() => setShowArchived(true)}
              >
                Colegios retirados ({catalog.schools.filter((s) => !s.active).length})
              </button>
            </div>
            <label className="flex min-w-0 items-center gap-2 text-sm">
              <Search size={16} aria-hidden="true" />
              <span className="sr-only">Buscar colegio</span>
              <input
                type="search"
                placeholder="Buscar colegio"
                className="cpt-input"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </label>
          </div>
          {loading && (
            <p role="status" className="text-sm text-fg2">
              Cargando colegios…
            </p>
          )}
          {!loading && matches.length === 0 && (
            <p className="rounded-card border border-line/20 p-5 text-fg2">
              {search
                ? 'No hay colegios que coincidan con la búsqueda.'
                : showArchived
                  ? 'No hay colegios retirados.'
                  : 'Todavía no hay colegios publicados. Añade el primero desde este panel o desde Drive.'}
            </p>
          )}
          <ul
            className="space-y-3"
            aria-label={showArchived ? 'Colegios retirados' : 'Colegios publicados'}
          >
            {matches.map((school) => (
              <li key={school.key} className="rounded-card border border-line/20 p-4 sm:p-5">
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="min-w-0 flex-1">
                    <h3 className="break-words font-geist text-lg font-medium">{school.name}</h3>
                    <p className="mt-1 text-sm text-fg2">
                      {school.place}
                      {school.address ? ` · ${school.address}` : ''}
                    </p>
                    {school.visitedAt && (
                      <p className="mt-1 text-sm text-fg2">
                        Visita:{' '}
                        {new Date(school.visitedAt + 'T12:00:00').toLocaleDateString('es-CL')}
                      </p>
                    )}
                    {school.issue && <p className="mt-2 text-sm text-fg2">{school.issue}</p>}
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      className={driveButton}
                      disabled={busy}
                      aria-label={`Editar ${school.name}`}
                      onClick={() => start(school)}
                    >
                      <Pencil size={15} aria-hidden="true" />
                      Editar
                    </button>
                    {school.active ? (
                      <button
                        className={driveButton}
                        disabled={busy}
                        aria-label={`Quitar ${school.name}`}
                        onClick={() => {
                          setConfirm(school);
                          setError('');
                          setMessage('');
                        }}
                      >
                        <Trash2 size={15} aria-hidden="true" />
                        Quitar
                      </button>
                    ) : (
                      <button
                        className={driveButton}
                        disabled={busy}
                        aria-label={`Restaurar ${school.name}`}
                        onClick={() =>
                          void mutate(
                            () =>
                              write(
                                `/admin/schools/${school.key}`,
                                { ...school, active: true },
                                'PUT',
                              ),
                            'Colegio restaurado en la página.',
                          )
                        }
                      >
                        <RotateCcw size={15} aria-hidden="true" />
                        Restaurar
                      </button>
                    )}
                  </div>
                </div>
                <div className="mt-4 flex flex-wrap gap-2">
                  {school.folderUrl && (
                    <a
                      className={driveButton}
                      href={school.folderUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <FolderOpen size={15} aria-hidden="true" />
                      Ver datos y fotos en Drive
                      <span className="sr-only"> (se abre en una pestaña nueva)</span>
                    </a>
                  )}
                  {school.active && <FileUpload destination={school.key} />}
                </div>
              </li>
            ))}
          </ul>
        </div>
      )}
    </Modal>
  );
}
