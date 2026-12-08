import { Readable } from 'node:stream';
import { validateSchool, schoolError } from '../../modules/schools/school-validation.mjs';

const folderMime = 'application/vnd.google-apps.folder';
const fields =
  'id,name,mimeType,parents,trashed,webViewLink,isAppAuthorized,size,modifiedTime,appProperties';
const dataNames = new Set(['colegio.json', 'colegio.cibereduca.json']);
const validId = (id) => typeof id === 'string' && /^[\w-]+$/.test(id);

export function schoolDrive(api, config) {
  async function metadata(id) {
    if (!validId(id)) throw schoolError(400, 'ID de carpeta no válido.');
    const { data } = await api.files.get({ fileId: id, fields, supportsAllDrives: true });
    if (data.trashed) throw schoolError(404, 'La carpeta o ficha ya no está disponible en Drive.');
    return data;
  }
  async function area() {
    const root = await metadata(config.rootId);
    const schools = await metadata(config.schoolsId);
    if (
      root.mimeType !== folderMime ||
      schools.mimeType !== folderMime ||
      !schools.parents?.includes(root.id)
    )
      throw schoolError(403, 'La carpeta Colegios debe estar dentro de CiberEduca.');
    return schools;
  }
  async function folder(id) {
    await area();
    const item = await metadata(id);
    if (item.mimeType !== folderMime || !item.parents?.includes(config.schoolsId))
      throw schoolError(403, 'Solo se pueden gestionar carpetas hijas directas de Colegios.');
    return item;
  }
  async function children(parent, foldersOnly = false) {
    const items = [];
    let pageToken;
    do {
      const { data } = await api.files.list({
        q: `'${parent}' in parents and trashed = false${foldersOnly ? ` and mimeType = '${folderMime}'` : " and (name = 'colegio.json' or name = 'colegio.cibereduca.json')"}`,
        fields: `nextPageToken,files(${fields})`,
        pageSize: 100,
        pageToken,
        supportsAllDrives: true,
        includeItemsFromAllDrives: true,
      });
      items.push(...(data.files || []));
      if (items.length > 2000)
        throw schoolError(
          413,
          'Hay demasiadas carpetas o fichas para sincronizar en una consulta.',
        );
      pageToken = data.nextPageToken;
    } while (pageToken);
    return items.filter(
      (item) =>
        !item.trashed &&
        (foldersOnly
          ? item.mimeType === folderMime
          : dataNames.has(item.name) &&
            item.mimeType !== folderMime &&
            !item.mimeType?.startsWith('application/vnd.google-apps.')),
    );
  }
  async function readData(file, parent) {
    const current = await metadata(file.id);
    if (
      !current.parents?.includes(parent) ||
      !dataNames.has(current.name) ||
      current.mimeType === folderMime ||
      current.mimeType?.startsWith('application/vnd.google-apps.')
    )
      throw schoolError(403, 'La ficha no pertenece a la carpeta del colegio.');
    if (Number(current.size || 0) > 16384)
      throw schoolError(413, 'La ficha colegio.json admite hasta 16 KB.');
    const response = await api.files.get(
      { fileId: current.id, alt: 'media', supportsAllDrives: true },
      { responseType: 'stream' },
    );
    let size = 0;
    const chunks = [];
    for await (const chunk of response.data) {
      const buffer = Buffer.from(chunk);
      size += buffer.length;
      if (size > 16384) {
        response.data.destroy();
        throw schoolError(413, 'La ficha colegio.json admite hasta 16 KB.');
      }
      chunks.push(buffer);
    }
    let input;
    try {
      input = JSON.parse(
        Buffer.concat(chunks)
          .toString('utf8')
          .replace(/^\uFEFF/, ''),
      );
    } catch {
      throw schoolError(400, 'La ficha colegio.json no contiene JSON válido.');
    }
    return validateSchool(input);
  }
  async function readFolder(item) {
    const files = (await children(item.id)).sort(
      (a, b) =>
        (b.modifiedTime || '').localeCompare(a.modifiedTime || '') || b.id.localeCompare(a.id),
    );
    const sourceRevision = files.length ? `${files[0].id}:${files[0].modifiedTime || ''}` : '';
    if (!files.length) return { folder: item, data: null, issue: '', sourceRevision };
    try {
      return { folder: item, data: await readData(files[0], item.id), issue: '', sourceRevision };
    } catch (error) {
      if (!error.publicError) throw error;
      return { folder: item, data: null, issue: error.message, sourceRevision };
    }
  }
  async function write(id, input, expectedRevision) {
    const data = validateSchool(input);
    const item = await folder(id);
    const files = await children(id);
    const latest = [...files].sort(
      (a, b) =>
        (b.modifiedTime || '').localeCompare(a.modifiedTime || '') || b.id.localeCompare(a.id),
    )[0];
    if (
      expectedRevision !== undefined &&
      expectedRevision !== (latest ? `${latest.id}:${latest.modifiedTime || ''}` : '')
    )
      throw schoolError(
        409,
        'La ficha cambió directamente en Drive. Sincroniza el listado antes de guardar.',
      );
    // drive.file permits updates to app-associated files. A manually uploaded
    // colegio.json remains intact; the app writes its own clearly named copy.
    const writable = files
      .filter((file) => file.isAppAuthorized === true)
      .sort((a, b) => (b.modifiedTime || '').localeCompare(a.modifiedTime || ''))[0];
    const body = JSON.stringify(data, null, 2) + '\n';
    const media = { mimeType: 'application/json', body: Readable.from([body]) };
    let saved;
    if (writable) {
      const current = await metadata(writable.id);
      if (!current.parents?.includes(id))
        throw schoolError(403, 'La ficha se movió fuera del colegio.');
      saved = await api.files.update({
        fileId: writable.id,
        media,
        fields,
        supportsAllDrives: true,
      });
    } else {
      saved = await api.files.create({
        requestBody: {
          name: files.length ? 'colegio.cibereduca.json' : 'colegio.json',
          parents: [id],
          appProperties: { cibereducaSchoolFolder: id },
        },
        media,
        fields,
        supportsAllDrives: true,
      });
    }
    const verified = await readData(saved.data, id);
    if (JSON.stringify(verified) !== JSON.stringify(data))
      throw schoolError(
        409,
        'La ficha cambió mientras se guardaba. Sincroniza y vuelve a intentarlo.',
      );
    let folderInfo = item;
    if (item.isAppAuthorized && item.name !== data.name) {
      folderInfo = (
        await api.files.update({
          fileId: id,
          requestBody: { name: data.name },
          fields,
          supportsAllDrives: true,
        })
      ).data;
    }
    return {
      folder: folderInfo,
      data: verified,
      issue: '',
      sourceRevision: `${saved.data.id}:${saved.data.modifiedTime || ''}`,
    };
  }
  return {
    async scan() {
      const parent = await area();
      const folders = await children(parent.id, true);
      const records = [];
      for (let offset = 0; offset < folders.length; offset += 4)
        records.push(...(await Promise.all(folders.slice(offset, offset + 4).map(readFolder))));
      return { folderUrl: parent.webViewLink || '', records };
    },
    async create(input) {
      const data = validateSchool(input);
      await area();
      const { data: created } = await api.files.create({
        requestBody: { name: data.name, mimeType: folderMime, parents: [config.schoolsId] },
        fields,
        supportsAllDrives: true,
      });
      return write(created.id, data);
    },
    write,
  };
}
