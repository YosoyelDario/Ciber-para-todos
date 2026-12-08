import { schoolError, validateSchool } from '../../modules/schools/school-validation.mjs';
import { locateSchool } from '../../modules/schools/school-geolocation.mjs';

export async function synchronizeSchoolSheet({ drive, scanned, known, recordFor, keyForFolder }) {
  const sheet = await drive.schoolSheet.read();
  const byKey = new Map([...known.values()].map((record) => [record.key, record]));
  const folders = new Map(scanned.records.map((entry) => [entry.folder.id, entry]));
  // Validate all associations before creating folders or publishing changes.
  const plans = sheet.rows.map((row) => {
    const existing = byKey.get(row.key) || known.get(row.folderId);
    if (
      (existing && row.key && row.key !== existing.key) ||
      (existing && row.folderId && row.folderId !== existing.folderId)
    )
      throw schoolError(
        409,
        `Fila ${row.rowNumber}: el ID del colegio y su carpeta no coinciden. Conserva las columnas automáticas.`,
      );
    const folderId = existing?.folderId || row.folderId;
    if (!existing && row.key && (!folderId || row.key !== keyForFolder(folderId)))
      throw schoolError(
        400,
        `Fila ${row.rowNumber}: para añadir un colegio deja vacíos los identificadores automáticos.`,
      );
    if (folderId && !folders.has(folderId) && !existing)
      throw schoolError(403, `Fila ${row.rowNumber}: la carpeta no está dentro de Colegios.`);
    return { row, existing, folderId };
  });
  const changes = [],
    pending = [],
    locationIssues = [],
    present = new Set(),
    associatedFolders = new Set();
  for (const { row, existing, folderId } of plans) {
    // A text-only move in Sheets must not leave the marker at the old address.
    let data = row.data,
      resolveIssue = row.locationIssue;
    const moved =
      existing &&
      data &&
      (data.place !== existing.place || data.address !== existing.address) &&
      data.lat === existing.lat &&
      data.lng === existing.lng;
    if (moved) {
      try {
        data = validateSchool(locateSchool(data));
      } catch (error) {
        if (!error.publicError) throw error;
        resolveIssue = error.message;
      }
    }
    if (resolveIssue) {
      const issue = `Fila ${row.rowNumber} de Colegios: ${resolveIssue}`;
      locationIssues.push(issue);
      if (folderId) associatedFolders.add(folderId);
      if (existing) {
        present.add(existing.key);
        changes.push({
          ...existing,
          active: existing.active && row.rawCells[9] !== false,
          sheetRevision: row.revision,
          issue,
        });
      }
      continue;
    }
    let record;
    if (!folderId) {
      // A draft remains unpublished if the user deletes/edits the row mid-create.
      const draft = await drive.schools.create({ ...data, active: false });
      const intended = recordFor({ ...draft, data });
      const saved = await drive.schoolSheet.save(intended, { fromRevision: row.revision });
      const completed = await drive.schools.write(draft.folder.id, data, draft.sourceRevision);
      record = { ...recordFor(completed), sheetRevision: saved.revision };
    } else if (!folders.has(folderId)) {
      record = {
        ...existing,
        ...row.data,
        active: false,
        issue: 'La carpeta se eliminó o se movió fuera de Colegios.',
      };
      const saved = await drive.schoolSheet.save(record, { expectedRevision: row.revision });
      record.sheetRevision = saved.revision;
    } else {
      let entry = folders.get(folderId);
      if (!entry.data || JSON.stringify(entry.data) !== JSON.stringify(data))
        entry = await drive.schools.write(folderId, data, entry.sourceRevision);
      record = { ...recordFor(entry, existing), sheetRevision: row.revision };
      if (
        moved ||
        row.automatic ||
        row.key !== record.key ||
        row.folderId !== record.folderId ||
        row.folderUrl !== record.folderUrl
      ) {
        const saved = await drive.schoolSheet.save(
          record,
          row.key ? { expectedRevision: row.revision } : { fromRevision: row.revision },
        );
        record.sheetRevision = saved.revision;
      }
    }
    changes.push(record);
    present.add(record.key);
    associatedFolders.add(record.folderId);
  }
  for (const existing of known.values()) {
    if (present.has(existing.key)) continue;
    const data = validateSchool({ ...existing, active: false });
    let entry = folders.get(existing.folderId);
    if (entry && (!entry.data || JSON.stringify(entry.data) !== JSON.stringify(data)))
      entry = await drive.schools.write(existing.folderId, data, entry.sourceRevision);
    changes.push({
      ...(entry ? recordFor({ ...entry, data }, existing) : { ...existing, ...data }),
      sheetRevision: '',
      issue: 'La fila se retiró de Google Sheets. Puedes restaurar el colegio desde el panel.',
    });
    associatedFolders.add(existing.folderId);
  }
  for (const entry of scanned.records) {
    if (associatedFolders.has(entry.folder.id)) continue;
    if (entry.data?.active && !known.has(entry.folder.id)) {
      const record = recordFor(entry);
      const saved = await drive.schoolSheet.save(record, { expectedRevision: '' });
      changes.push({ ...record, sheetRevision: saved.revision });
    } else {
      pending.push({
        folderId: entry.folder.id,
        name: entry.folder.name,
        folderUrl: entry.folder.webViewLink || '',
        issue:
          entry.issue ||
          'Completa los datos para incorporar esta carpeta a la planilla y a la página.',
      });
    }
  }
  return { changes, pending, locationIssues, sheetUrl: sheet.url, folderUrl: scanned.folderUrl };
}
