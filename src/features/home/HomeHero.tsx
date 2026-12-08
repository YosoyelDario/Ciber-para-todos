import { Sparkles } from 'lucide-react';
import { useSchools } from '@/features/schools/SchoolProvider';
import { temas } from '@/features/topics/topics';
import TopicMosaic from './TopicMosaic';

export default function HomeHero() {
  const { schools: colegios, ready } = useSchools();
  return (
    <section
      id="top"
      className="cpt-hero relative overflow-hidden px-6 pb-24 pt-14 text-center text-white sm:pt-20"
    >
      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-40 bg-gradient-to-b from-transparent to-canvas" />

      <div className="relative mx-auto max-w-[820px]">
        <div className="inline-flex items-center gap-2 rounded-full border border-white/40 bg-black/15 px-3.5 py-1.5 text-sm font-medium">
          <Sparkles aria-hidden="true" size={14} strokeWidth={1.5} /> Programa de alfabetización
          digital
        </div>

        <h1 className="mx-auto mt-6 max-w-[22ch] font-medium text-display">
          Navegar seguro empieza en la sala de clases
        </h1>

        <div className="mt-8 flex justify-center gap-10">
          <div>
            <div className="font-geist text-[2.5rem] font-medium leading-none">{temas.length}</div>
            <div className="mt-2 text-sm text-white/95">temas para conversar</div>
          </div>
          <div>
            <div className="font-geist text-[2.5rem] font-medium leading-none">
              {ready ? colegios.length : '…'}
            </div>
            <div className="mt-2 text-sm text-white/95">colegios visitados</div>
          </div>
        </div>

        <div className="mt-8 flex flex-wrap justify-center gap-3">
          <a
            href="#temas"
            className="rounded-full bg-white px-5 py-2.5 text-[0.9375rem] text-[#161616] transition hover:bg-white/90"
          >
            Ver los temas
          </a>
          <a
            href="#colegios"
            className="rounded-full border border-white/50 px-5 py-2.5 text-[0.9375rem] text-white transition hover:bg-white/10"
          >
            Ver los colegios
          </a>
        </div>
      </div>

      <TopicMosaic />
    </section>
  );
}
