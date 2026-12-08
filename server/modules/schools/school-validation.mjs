export function schoolError(status, message) {
  return Object.assign(new Error(message), { status, publicError: true });
}

export const validVisitDate = (value) =>
  typeof value === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(value) &&
  Number.isFinite(Date.parse(value)) &&
  new Date(value).toISOString().slice(0, 10) === value;

export function validateSchool(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input))
    throw schoolError(400, 'La ficha del colegio debe ser un objeto JSON.');
  if (input.version !== undefined && input.version !== 1)
    throw schoolError(400, 'La versión de la ficha colegio.json no es compatible. Usa version: 1.');
  const text = (key, label, max, required = false) => {
    const value = input[key] ?? '';
    if (
      typeof value !== 'string' ||
      value.length > max ||
      /[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]/.test(value) ||
      (required && !value.trim())
    )
      throw schoolError(400, `${label}: completa un texto válido de hasta ${max} caracteres.`);
    return value.trim();
  };
  const coordinate = (key, max) => {
    const value = input[key];
    if ((typeof value !== 'number' && typeof value !== 'string') || String(value).trim() === '')
      throw schoolError(400, 'Indica la latitud y la longitud para ubicar el colegio en el mapa.');
    const number = Number(String(value).trim().replace(',', '.'));
    if (!Number.isFinite(number) || Math.abs(number) > max)
      throw schoolError(400, `${key === 'lat' ? 'Latitud' : 'Longitud'} fuera de rango.`);
    return number;
  };
  const website = text('website', 'Sitio web', 500);
  if (website) {
    let url;
    try {
      url = new URL(website);
    } catch {
      throw schoolError(400, 'El sitio web debe ser una dirección https:// válida.');
    }
    if (url.protocol !== 'https:' || url.username || url.password)
      throw schoolError(400, 'El sitio web debe ser una dirección https:// válida.');
  }
  const visitedAt = text('visitedAt', 'Fecha de visita', 10);
  if (visitedAt && !validVisitDate(visitedAt))
    throw schoolError(
      400,
      'La fecha de visita debe tener formato AAAA-MM-DD y ser una fecha real.',
    );
  const otherVisits = input.otherVisits ?? [];
  if (!Array.isArray(otherVisits) || otherVisits.length > 100 || !otherVisits.every(validVisitDate))
    throw schoolError(400, 'Revisa las otras fechas de visita. Cada fecha debe ser real.');
  const dates = [...new Set(otherVisits.filter((date) => date !== visitedAt))].sort();
  const contact = text('contact', 'Contacto del colegio', 250);
  if (input.active !== undefined && typeof input.active !== 'boolean')
    throw schoolError(400, 'El estado del colegio debe ser verdadero o falso.');
  return {
    version: 1,
    name: text('name', 'Nombre', 160, true),
    place: text('place', 'Comuna o ciudad', 120, true),
    address: text('address', 'Dirección', 250),
    lat: coordinate('lat', 90),
    lng: coordinate('lng', 180),
    visitedAt,
    description: text('description', 'Descripción', 2000),
    website,
    active: input.active ?? true,
    ...(contact ? { contact } : {}),
    ...(dates.length ? { otherVisits: dates } : {}),
  };
}

export function publicSchool(record) {
  const { key, name, place, address, lat, lng, visitedAt, description, website } = record;
  return {
    key,
    name,
    place,
    address,
    lat,
    lng,
    visitedAt,
    description,
    website,
    ...(record.otherVisits?.length ? { otherVisits: record.otherVisits } : {}),
  };
}
