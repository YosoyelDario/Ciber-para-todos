import { destinationKey, useDriveFiles } from '@/services/GoogleDriveProvider';
import type { Tema } from '@/features/topics/topics';
import FileUpload from '../files/FileUpload';
import MaterialPlayer from '../files/MaterialPlayer';
import { FileState } from '@/components/ui/FileStatus';

function TopicFiles({ title }: { title: string }) {
  const key = destinationKey('material', title);
  const { files, loading, error, retry } = useDriveFiles(key, true);
  return (
    <section>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="font-geist text-2xl font-medium">Materiales para la clase</h2>
        <FileUpload destination={key} />
      </div>
      <FileState loading={loading} error={error} empty={!files.length} retry={retry} />
      <MaterialPlayer files={files} />
    </section>
  );
}
export function TopicPage({ tema }: { tema: Tema }) {
  const Icon = tema.icon;
  return (
    <article id="top" className="mx-auto max-w-[1100px] px-6 pb-20 pt-8">
      <a href="./#temas" className="text-sm font-medium underline underline-offset-4">
        Volver a los temas
      </a>
      <header className="mb-8 mt-7 border-b border-line/25 pb-7">
        <div className="flex items-center gap-3 text-fg2">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-[rgb(var(--pucv-blue))] text-white">
            <Icon aria-hidden="true" />
          </span>
          {tema.group}
        </div>
        <h1 className="mt-5 font-geist text-heading font-medium">{tema.title}</h1>
        <p className="mt-5 max-w-[65ch] text-lg">{tema.body}</p>
      </header>
      <section className="mb-10 grid gap-6 sm:grid-cols-2" aria-label="Consejos y ejemplo">
        <div>
          <h2 className="font-geist text-2xl font-medium">Cómo cuidarte</h2>
          <ul className="mt-3 list-disc space-y-2 pl-5">
            {tema.tips.map((tip) => (
              <li key={tip}>{tip}</li>
            ))}
          </ul>
        </div>
        {tema.example && (
          <aside className="rounded-card border border-line/25 bg-surface p-5">
            <h2 className="font-geist text-xl font-medium">Un ejemplo</h2>
            <p className="mt-3">{tema.example.replace(/^Ejemplo:\s*/i, '')}</p>
          </aside>
        )}
      </section>
      <TopicFiles title={tema.title} />
    </article>
  );
}
