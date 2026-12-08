import { readFileSync } from 'node:fs';
import { schoolError } from './school-validation.mjs';

function normalize(text) {
  return String(text ?? '')
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}
const directory = readFileSync(
  new URL('../../catalogs/mineduc-school-locations.tsv', import.meta.url),
  'utf8',
)
  .trimEnd()
  .split('\n')
  .map((line) => {
    const [rbd, name, place, address, lat, lng] = line.split('\t');
    const school = { rbd, name, place, address, lat: Number(lat), lng: Number(lng) };
    const title = normalize(name),
      street = normalize(address),
      city = normalize(place);
    return { school, title, street, city, words: (title + ' ' + street + ' ' + city).split(' ') };
  });
const streetKey = (text) =>
  normalize(text)
    .replace(/\bs n\b/g, '')
    .trim();

export function searchSchoolLocations(input) {
  const query = normalize(input);
  if (query.length < 3 || query.length > 200) return { results: [], exact: null };
  const words = query.split(' ');
  const matches = [];
  for (const row of directory) {
    const { title, street, city, school } = row;
    const exact = [school.rbd, title, title + ' ' + city, street, street + ' ' + city].includes(
      query,
    );
    if (
      !exact &&
      !words.every((word) =>
        row.words.some((part) => (/^\d+$/.test(word) ? part === word : part.startsWith(word))),
      )
    )
      continue;
    const rank = exact ? 0 : title.startsWith(query) || street.startsWith(query) ? 1 : 2;
    matches.push({ school, rank });
  }
  matches.sort((a, b) => a.rank - b.rank || a.school.name.localeCompare(b.school.name, 'es'));
  return {
    results: matches.slice(0, 8).map((item) => item.school),
    exact: matches[0]?.rank === 0 && matches[1]?.rank !== 0 ? matches[0].school : null,
  };
}

// Only a unique official name or street can publish a point without a person's selection.
export function locateSchool(input) {
  const city = normalize(input.place),
    name = normalize(input.name),
    street = streetKey(input.address);
  let matches = directory.filter(
    (row) =>
      (!city || row.city === city) &&
      (street ? row.street && streetKey(row.street) === street : row.title === name),
  );
  if (matches.length > 1 && name) matches = matches.filter((row) => row.title === name);
  if (matches.length !== 1)
    throw schoolError(
      400,
      'La ubicación no tiene una coincidencia única. Revisa el nombre, la dirección y la comuna, o selecciona el punto en el mapa desde el panel.',
    );
  const found = matches[0].school;
  return {
    ...input,
    place: input.place || found.place,
    address: input.address || found.address,
    lat: found.lat,
    lng: found.lng,
  };
}
