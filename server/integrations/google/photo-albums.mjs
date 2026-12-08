import { schoolError } from '../../modules/schools/school-validation.mjs';

const folderMime = 'application/vnd.google-apps.folder';
const fields = 'id,name,mimeType,parents,trashed';
export function schoolPhotoFolders(api) {
  const pending = new Map();
  async function folders(parent) {
    const items = [];
    let pageToken;
    do {
      const { data } = await api.files.list({
        q: `'${parent}' in parents and trashed = false and mimeType = '${folderMime}'`,
        fields: `nextPageToken,files(${fields})`,
        pageSize: 100,
        pageToken,
        supportsAllDrives: true,
        includeItemsFromAllDrives: true,
      });
      items.push(
        ...(data.files || []).filter(
          (item) => item.mimeType === folderMime && !item.trashed && item.parents?.includes(parent),
        ),
      );
      pageToken = data.nextPageToken;
    } while (pageToken);
    return items;
  }
  async function named(parent, name, existing, create) {
    const matches = existing.filter((folder) => folder.name === name);
    if (matches.length > 1)
      throw schoolError(
        409,
        `Hay dos carpetas «${name}» en el mismo álbum. Unifica sus fotos en Drive.`,
      );
    if (matches.length || !create) return matches[0];
    const { data } = await api.files.create({
      requestBody: { name, mimeType: folderMime, parents: [parent] },
      fields,
      supportsAllDrives: true,
    });
    return data;
  }
  async function read(school) {
    const photos = await named(school, 'Fotos', await folders(school), false);
    if (!photos) return [];
    const children = await folders(photos.id);
    return children.filter((folder) => /^[1-9]\d{3}$/.test(folder.name));
  }
  async function uploadParent(school, value) {
    const year =
      value ??
      new Intl.DateTimeFormat('es-CL', { year: 'numeric', timeZone: 'America/Santiago' }).format(
        new Date(),
      );
    if (!/^[1-9]\d{3}$/.test(String(year)))
      throw schoolError(400, 'Indica un año válido para las fotografías.');
    // Serialize folder creation for concurrent uploads to the same school.
    const previous = pending.get(school) || Promise.resolve();
    const result = previous
      .catch(() => {})
      .then(async () => {
        const photos = await named(school, 'Fotos', await folders(school), true);
        const target = await named(photos.id, String(year), await folders(photos.id), true);
        return target.id;
      });
    pending.set(school, result);
    try {
      return await result;
    } finally {
      if (pending.get(school) === result) pending.delete(school);
    }
  }
  async function contains(school, parent, metadata) {
    if (!parent) return false;
    const year = await metadata(parent);
    if (year.mimeType !== folderMime || !/^[1-9]\d{3}$/.test(year.name) || !year.parents?.[0])
      return false;
    const photos = await metadata(year.parents[0]);
    return (
      photos.mimeType === folderMime && photos.name === 'Fotos' && photos.parents?.includes(school)
    );
  }
  return { read, uploadParent, contains };
}
