import type { Colegio } from '@/features/schools/schoolTypes';
import { useDriveFiles, useVisible } from '@/services/GoogleDriveProvider';
import { SchoolPhotoGallery } from './SchoolPhotoGallery';
import { FileState } from '@/components/ui/FileStatus';
import FileUpload from '../files/FileUpload';

export default function SchoolDriveAlbum({ school, year }: { school: Colegio; year?: string }) {
  const { ref, visible } = useVisible();
  const key = school.key;
  const { files, loading, error, retry } = useDriveFiles(key, visible, year);
  const photos = files.map((f) => ({
    src: f.url,
    alt: f.description || `${school.name}: ${f.name}`,
  }));
  return (
    <div ref={ref} className="mt-3">
      <h4 className="font-medium">{year ? 'Fotografías de ' + year : 'Fotos de las visitas'}</h4>
      <FileState loading={loading} error={error} empty={!photos.length} retry={retry} />
      {photos.length > 0 && (
        <SchoolPhotoGallery
          key={photos.map((p) => p.src).join('|')}
          photos={photos}
          schoolName={school.name}
        />
      )}
      {!year && !photos.length && school.photos && school.photos.length > 0 && (
        <SchoolPhotoGallery photos={school.photos} schoolName={school.name} />
      )}
      <div className="mt-3">
        <FileUpload destination={key} year={year} />
      </div>
    </div>
  );
}
