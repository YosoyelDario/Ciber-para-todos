import { schoolError } from '../../modules/schools/school-validation.mjs';
import {
  extraSchoolHeaders,
  parseSchoolSheet,
  schoolSheetRow,
  schoolRowRevision,
} from './school-spreadsheet-rows.mjs';

export function schoolSheet(api, drive, config, { spreadsheetId, tabName = 'Colegios' }) {
  if (!/^[\w-]+$/.test(spreadsheetId)) throw schoolError(400, 'ID de Google Sheets no válido.');
  const quoted = "'" + tabName.replaceAll("'", "''") + "'";
  const options = { timeout: 25000 };
  async function read() {
    const fields = 'id,mimeType,parents,trashed,webViewLink';
    const [root, area, file] = await Promise.all(
      [config.rootId, config.schoolsId, spreadsheetId].map((fileId) =>
        drive.files
          .get({ fileId, fields, supportsAllDrives: true }, options)
          .then((response) => response.data),
      ),
    );
    if (
      root.trashed ||
      area.trashed ||
      file.trashed ||
      root.mimeType !== 'application/vnd.google-apps.folder' ||
      area.mimeType !== 'application/vnd.google-apps.folder' ||
      !area.parents?.includes(root.id) ||
      file.mimeType !== 'application/vnd.google-apps.spreadsheet' ||
      !file.parents?.includes(area.id)
    )
      throw schoolError(
        403,
        'La planilla debe permanecer dentro de la carpeta Colegios de CiberEduca.',
      );
    const { data: metadata } = await api.spreadsheets.get(
      {
        spreadsheetId,
        fields:
          'spreadsheetId,spreadsheetUrl,sheets(properties(sheetId,title,gridProperties(rowCount,columnCount)))',
      },
      options,
    );
    const tab = metadata.sheets?.find((sheet) => sheet.properties.title === tabName)?.properties;
    if (!tab)
      throw schoolError(
        400,
        `No se encontró la pestaña «${tabName}». Conserva su nombre para sincronizar.`,
      );
    if (tab.gridProperties.rowCount > 3000)
      throw schoolError(
        413,
        'La planilla admite hasta 3000 filas. Reduce las filas vacías sobrantes antes de sincronizar.',
      );
    const lastColumn = tab.gridProperties.columnCount >= 14 ? 'N' : 'L';
    const { data } = await api.spreadsheets.values.get(
      {
        spreadsheetId,
        range: `${quoted}!A1:${lastColumn}${tab.gridProperties.rowCount}`,
        valueRenderOption: 'UNFORMATTED_VALUE',
        dateTimeRenderOption: 'SERIAL_NUMBER',
      },
      options,
    );
    const extended = extraSchoolHeaders.every((header, i) => data.values?.[0]?.[12 + i] === header);
    return {
      rows: parseSchoolSheet(data.values || []),
      url: metadata.spreadsheetUrl || file.webViewLink,
      sheetId: tab.sheetId,
      rowCount: tab.gridProperties.rowCount,
      width: extended ? 14 : 12,
    };
  }
  async function save(record, { expectedRevision, fromRevision } = {}) {
    const current = await read();
    const row =
      current.rows.find((item) => item.key === record.key) ||
      (fromRevision
        ? current.rows.find((item) => !item.key && item.revision === fromRevision)
        : undefined);
    if (fromRevision && !row)
      throw schoolError(
        409,
        'La fila nueva cambió o se eliminó mientras se creaba su carpeta. Sincroniza de nuevo.',
      );
    if (expectedRevision !== undefined && (row?.revision || '') !== expectedRevision)
      throw schoolError(
        409,
        'Este colegio cambió en Google Sheets. Sincroniza el listado antes de guardar.',
      );
    if (row?.folderId && row.folderId !== record.folderId)
      throw schoolError(
        409,
        'La fila está asociada a otra carpeta. Revisa las columnas automáticas.',
      );
    if (current.width === 12 && (record.contact || record.otherVisits?.length))
      throw schoolError(
        400,
        'Añade las columnas «Contacto del colegio» y «Otras fechas de visita» en M y N de la planilla.',
      );
    const cells = schoolSheetRow(record).slice(0, current.width);
    if (row) {
      const previous = !row.data
        ? row.rawCells.slice()
        : schoolSheetRow({
            ...row.data,
            key: row.key,
            folderId: row.folderId,
            folderUrl: row.folderUrl,
          });
      if (row.automatic) for (const col of [2, 3, 4, 5]) previous[col] = row.rawCells[col] ?? '';
      const ranges = cells.flatMap((value, column) =>
        value === previous[column]
          ? []
          : [
              {
                range: `${quoted}!${String.fromCharCode(65 + column)}${row.rowNumber}`,
                values: [[value]],
              },
            ],
      );
      if (ranges.length)
        await api.spreadsheets.values.batchUpdate(
          { spreadsheetId, requestBody: { valueInputOption: 'RAW', data: ranges } },
          options,
        );
    } else {
      // Empty checkbox cells count as data to values.append. Insert a row just
      // below the actual records instead, preserving other rows atomically.
      const nextRow = Math.max(1, ...current.rows.map((item) => item.rowNumber)) + 1;
      const index = Math.max(1, Math.min(nextRow - 1, current.rowCount - 1));
      const requests =
        current.rowCount < 2
          ? [{ appendDimension: { sheetId: current.sheetId, dimension: 'ROWS', length: 1 } }]
          : [
              {
                insertDimension: {
                  range: {
                    sheetId: current.sheetId,
                    dimension: 'ROWS',
                    startIndex: index,
                    endIndex: index + 1,
                  },
                  inheritFromBefore: true,
                },
              },
            ];
      const values = cells.map((value) => ({
        userEnteredValue:
          typeof value === 'boolean'
            ? { boolValue: value }
            : typeof value === 'number'
              ? { numberValue: value }
              : { stringValue: String(value) },
      }));
      requests.push({
        updateCells: {
          range: {
            sheetId: current.sheetId,
            startRowIndex: index,
            endRowIndex: index + 1,
            startColumnIndex: 0,
            endColumnIndex: current.width,
          },
          rows: [{ values }],
          fields: 'userEnteredValue',
        },
      });
      await api.spreadsheets.batchUpdate({ spreadsheetId, requestBody: { requests } }, options);
    }
    const verified = await read();
    const saved = verified.rows.find((item) => item.key === record.key);
    if (!saved || saved.revision !== schoolRowRevision(record))
      throw schoolError(
        409,
        'La fila cambió durante el guardado. Sincroniza antes de volver a editar.',
      );
    return { revision: saved.revision, url: verified.url };
  }
  return { read, save };
}
