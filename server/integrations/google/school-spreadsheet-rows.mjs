import { createHash } from 'node:crypto';
import { schoolError, validateSchool } from '../../modules/schools/school-validation.mjs';
import { locateSchool } from '../../modules/schools/school-geolocation.mjs';

export const schoolSheetHeaders = [
  'ID del colegio',
  'Colegio',
  'Comuna o ciudad',
  'Dirección',
  'Latitud',
  'Longitud',
  'Fecha de visita',
  'Descripción de la visita',
  'Sitio web',
  'Visible',
  'Carpeta de fotos',
  'ID de carpeta',
];
export const extraSchoolHeaders = ['Contacto del colegio', 'Otras fechas de visita'];
const epoch = Date.UTC(1899, 11, 30);
export const dateToSerial = (date) =>
  date ? (Date.parse(date + 'T00:00:00Z') - epoch) / 86400000 : '';
function dateFromCell(value) {
  if (value === '' || value === undefined || value === null) return '';
  if (typeof value === 'number') {
    if (!Number.isFinite(value) || value < 0 || value > 2958465)
      throw schoolError(400, 'La fecha de visita no es válida.');
    return new Date(epoch + Math.floor(value) * 86400000).toISOString().slice(0, 10);
  }
  const text = String(value).trim();
  const localized = text.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/);
  return localized
    ? `${localized[3]}-${localized[2].padStart(2, '0')}-${localized[1].padStart(2, '0')}`
    : text;
}
function visibility(value, isNew) {
  if ((value === '' || value === undefined || value === null) && isNew) return true;
  if (typeof value === 'boolean') return value;
  if (['TRUE', 'VERDADERO', 'SÍ', 'SI', '1'].includes(String(value).trim().toUpperCase()))
    return true;
  if (['FALSE', 'FALSO', 'NO', '0'].includes(String(value).trim().toUpperCase())) return false;
  throw schoolError(400, 'Marca o desmarca la casilla Visible.');
}
export function schoolSheetRow(record) {
  const data = validateSchool(record);
  return [
    record.key || '',
    data.name,
    data.place,
    data.address,
    data.lat,
    data.lng,
    dateToSerial(data.visitedAt),
    data.description,
    data.website,
    data.active,
    record.folderUrl || '',
    record.folderId || '',
    data.contact || '',
    (data.otherVisits || []).join(', '),
  ];
}
export function schoolRowRevision(record) {
  return createHash('sha256')
    .update(
      JSON.stringify({
        key: record.key || '',
        folderId: record.folderId || '',
        data: validateSchool(record.data || record),
      }),
    )
    .digest('hex');
}
export function parseSchoolSheet(values) {
  if (
    !Array.isArray(values) ||
    !schoolSheetHeaders.every((header, index) => values[0]?.[index] === header)
  )
    throw schoolError(
      400,
      'Los encabezados de la pestaña Colegios cambiaron. Conserva los nombres originales de las columnas.',
    );
  const extended = extraSchoolHeaders.every((header, i) => values[0][12 + i] === header);
  const rows = [],
    keys = new Set(),
    folders = new Set(),
    newRows = new Set();
  for (let index = 1; index < values.length; index++) {
    const cells = values[index];
    // Google materializes unchecked checkbox validations on otherwise empty rows.
    // A visibility cell alone is not a school record.
    if (
      !cells?.some(
        (cell, column) => column !== 9 && cell !== '' && cell !== null && cell !== undefined,
      )
    )
      continue;
    try {
      const key = String(cells[0] || '').trim(),
        folderId = String(cells[11] || '').trim();
      if (key && (!/^school-[a-z0-9-]+$/.test(key) || key.length > 120))
        throw schoolError(
          400,
          'El ID del colegio no es válido; no modifiques las columnas automáticas.',
        );
      if (folderId && (!/^[\w-]+$/.test(folderId) || folderId.length > 200))
        throw schoolError(400, 'El ID de carpeta no es válido.');
      if ((key && keys.has(key)) || (folderId && folders.has(folderId)))
        throw schoolError(400, 'Hay un ID de colegio o carpeta duplicado.');
      const other = extended ? cells[13] : null;
      const otherVisits =
        typeof other === 'number'
          ? [dateFromCell(other)]
          : String(other || '')
              .split(/[,;\n]+/)
              .map((v) => v.trim())
              .filter(Boolean)
              .map(dateFromCell);
      let input = {
        name: cells[1],
        place: cells[2],
        address: cells[3],
        lat: cells[4],
        lng: cells[5],
        visitedAt: dateFromCell(cells[6]),
        description: cells[7],
        website: cells[8],
        active: visibility(cells[9], !key),
        contact: extended ? cells[12] : '',
        otherVisits,
      };
      const automatic = [input.lat, input.lng].every(
        (value) => value == null || String(value).trim() === '',
      );
      let locationIssue = '';
      if (automatic) {
        try {
          input = locateSchool(input);
        } catch (error) {
          if (!error.publicError) throw error;
          locationIssue = error.message;
        }
      }
      const data = locationIssue ? null : validateSchool(input);
      const record = { key, folderId, data };
      const revision = automatic
        ? createHash('sha256').update(JSON.stringify(cells)).digest('hex')
        : schoolRowRevision(record);
      if (!key && newRows.has(revision))
        throw schoolError(400, 'La misma fila nueva aparece más de una vez.');
      if (key) keys.add(key);
      if (folderId) folders.add(folderId);
      if (!key) newRows.add(revision);
      rows.push({
        ...record,
        rawCells: cells,
        automatic,
        locationIssue,
        folderUrl: String(cells[10] || ''),
        rowNumber: index + 1,
        revision,
      });
    } catch (error) {
      if (error.publicError)
        throw schoolError(error.status, `Fila ${index + 1} de «Colegios»: ${error.message}`);
      throw error;
    }
  }
  return rows;
}
