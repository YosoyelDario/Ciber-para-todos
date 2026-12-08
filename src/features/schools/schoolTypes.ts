export type Foto = { src: string; alt: string };

export type Colegio = {
  key: string;
  name: string;
  place: string;
  lat: number;
  lng: number;
  address?: string;
  description?: string;
  website?: string;
  visitedAt?: string;
  otherVisits?: string[];
  coverPhoto?: Foto;
  photos?: Foto[];
};
