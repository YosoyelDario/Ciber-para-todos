import { createHash } from 'node:crypto';
import { schoolError, validateSchool, publicSchool } from './school-validation.mjs';
import { synchronizeSchoolSheet } from '../../integrations/google/school-spreadsheet-sync.mjs';
import { locateSchool } from './school-geolocation.mjs';

export function createSchoolRegistry({ config, store, drive, seed = [] }) {
  const materials = config.destinations.filter((destination) => destination.kind === 'material');
  const seedRecords = config.destinations
    .filter((destination) => destination.kind === 'school' && destination.folderId)
    .flatMap((destination) => {
      const data = seed.find((school) => school.key === destination.key);
      return data
        ? [
            {
              ...validateSchool(data),
              key: destination.key,
              folderId: destination.folderId,
              folderUrl: '',
              issue: '',
            },
          ]
        : [];
    });
  store.seedSchools(seedRecords);
  const apply = () => {
    config.destinations = [
      ...materials,
      ...store
        .listSchools()
        .filter((school) => school.active)
        .map((school) => ({
          key: school.key,
          label: school.name,
          kind: 'school',
          folderId: school.folderId,
        })),
    ];
  };
  apply();
  let queue = Promise.resolve(),
    syncedAt = null,
    folderUrl = '',
    sheetUrl = '',
    pending = [],
    locationIssues = [],
    syncError = '';
  const exclusive = (action) => {
    const result = queue.then(action);
    queue = result.catch(() => {});
    return result;
  };
  const requireDrive = () => {
    if (!drive?.schools)
      throw schoolError(503, 'Conecta Google Drive para gestionar los colegios.');
    return drive.schools;
  };
  const keyForFolder = (id) =>
    'school-' + createHash('sha256').update(id).digest('hex').slice(0, 24);
  const snapshot = () => ({
    schools: store.listSchools(),
    pending,
    locationIssues,
    folderUrl,
    sheetUrl,
    source: drive?.schoolSheet ? 'google-sheets' : 'drive',
    syncedAt,
    syncError,
  });
  const fromForm = (input) =>
    validateSchool(
      [input.lat, input.lng].every((v) => v == null || String(v).trim() === '')
        ? locateSchool(input)
        : input,
    );
  const recordFor = (entry, existing) => ({
    ...entry.data,
    key: existing?.key || keyForFolder(entry.folder.id),
    folderId: entry.folder.id,
    folderUrl: entry.folder.webViewLink || existing?.folderUrl || '',
    issue: entry.issue || '',
    sourceRevision: entry.sourceRevision || '',
  });
  async function synchronize(initialize) {
    const scanned = await requireDrive().scan();
    const known = new Map(store.listSchools().map((school) => [school.folderId, school]));
    if (drive.schoolSheet) {
      const result = await synchronizeSchoolSheet({
        drive,
        scanned,
        known,
        recordFor,
        keyForFolder,
      });
      store.saveSchools(result.changes);
      pending = result.pending;
      locationIssues = result.locationIssues;
      sheetUrl = result.sheetUrl;
      folderUrl = result.folderUrl;
      syncedAt = new Date().toISOString();
      syncError = '';
      apply();
      return snapshot();
    }
    const entries = [];
    for (let entry of scanned.records) {
      const existing = known.get(entry.folder.id);
      if (initialize && existing && !entry.data && !entry.issue)
        entry = await requireDrive().write(entry.folder.id, existing, '');
      entries.push(entry);
    }
    const nextPending = [];
    const changes = [];
    for (const entry of entries) {
      const existing = known.get(entry.folder.id);
      if (entry.data) changes.push(recordFor(entry, existing));
      else if (existing)
        changes.push({
          ...existing,
          folderUrl: entry.folder.webViewLink || existing.folderUrl,
          sourceRevision: entry.sourceRevision || '',
          issue:
            entry.issue || 'Falta la ficha colegio.json. Conservamos los últimos datos guardados.',
        });
      else
        nextPending.push({
          folderId: entry.folder.id,
          name: entry.folder.name,
          folderUrl: entry.folder.webViewLink || '',
          issue: entry.issue || 'Completa los datos para mostrar este colegio en la página.',
        });
    }
    const present = new Set(entries.map((entry) => entry.folder.id));
    for (const existing of known.values())
      if (!present.has(existing.folderId))
        changes.push({
          ...existing,
          active: false,
          issue: 'La carpeta se eliminó o se movió fuera de Colegios.',
        });
    // A failed or partial scan never erases the last valid catalog.
    store.saveSchools(changes);
    pending = nextPending;
    folderUrl = scanned.folderUrl;
    syncedAt = new Date().toISOString();
    syncError = '';
    apply();
    return snapshot();
  }
  return {
    list: () => ({
      schools: store
        .listSchools()
        .filter((school) => school.active)
        .map(publicSchool),
      syncedAt,
      warning: syncError
        ? 'No se pudo actualizar el catálogo. Se muestran los últimos datos disponibles.'
        : '',
    }),
    snapshot,
    sync: ({ initialize = false } = {}) =>
      exclusive(async () => {
        try {
          return await synchronize(initialize);
        } catch (error) {
          syncError = error.publicError
            ? error.message
            : 'No se pudo sincronizar con Drive o Google Sheets. Se conserva el último catálogo disponible.';
          throw error;
        }
      }),
    create: (input) =>
      exclusive(async () => {
        const data = fromForm({ ...input, active: true });
        if (
          input.folderId &&
          store.listSchools().some((school) => school.folderId === input.folderId)
        )
          throw schoolError(
            409,
            'Esta carpeta ya tiene un colegio asociado. Edítalo desde el listado.',
          );
        let entry = input.folderId
          ? await requireDrive().write(
              input.folderId,
              drive.schoolSheet ? { ...data, active: false } : data,
            )
          : await requireDrive().create(drive.schoolSheet ? { ...data, active: false } : data);
        let record = recordFor({ ...entry, data });
        if (drive.schoolSheet) {
          const saved = await drive.schoolSheet.save(record, { expectedRevision: '' });
          entry = await requireDrive().write(entry.folder.id, data, entry.sourceRevision);
          record = { ...recordFor(entry), sheetRevision: saved.revision };
          sheetUrl = saved.url;
        }
        store.saveSchools([record]);
        pending = pending.filter((item) => item.folderId !== record.folderId);
        apply();
        return store.getSchool(record.key);
      }),
    update: (key, input) =>
      exclusive(async () => {
        const existing = store.getSchool(key);
        if (!existing) throw schoolError(404, 'El colegio ya no está registrado.');
        if (input.updatedAt !== existing.updatedAt)
          throw schoolError(
            409,
            'Otro administrador o Drive actualizó este colegio. Recarga el listado antes de guardar.',
          );
        const data = fromForm(input);
        if (drive?.schoolSheet) {
          const current = await drive.schoolSheet.read();
          if (
            (current.rows.find((row) => row.key === existing.key)?.revision || '') !==
            (existing.sheetRevision || '')
          )
            throw schoolError(
              409,
              'Este colegio cambió en Google Sheets. Sincroniza el listado antes de guardar.',
            );
        }
        const entry = await requireDrive().write(existing.folderId, data, existing.sourceRevision);
        let record = recordFor(entry, existing);
        if (drive.schoolSheet) {
          const saved = await drive.schoolSheet.save(record, {
            expectedRevision: existing.sheetRevision || '',
          });
          record.sheetRevision = saved.revision;
          sheetUrl = saved.url;
        }
        store.saveSchools([record]);
        apply();
        return store.getSchool(key);
      }),
  };
}
