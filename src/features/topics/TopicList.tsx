import { temas, topicHref } from '@/features/topics/topics';
import SectionHeader from '../../components/ui/SectionHeader';

export default function TopicList() {
  const groups = Array.from(new Set(temas.map((tema) => tema.group)));

  return (
    <section
      id="temas"
      aria-labelledby="temas-titulo"
      className="mx-auto max-w-[1200px] px-6 py-20"
    >
      <SectionHeader
        id="temas-titulo"
        title="Temas para conversar con los estudiantes"
        text="Elige una tarjeta para explorar los materiales, la explicación y los consejos de cada tema."
      />
      <div className="mt-12 space-y-12">
        {groups.map((group, groupIndex) => (
          <div key={group} role="group" aria-labelledby={`grupo-${groupIndex}`}>
            <h3
              id={`grupo-${groupIndex}`}
              className="mb-5 font-geist text-xl font-medium sm:text-2xl"
            >
              {group}
            </h3>
            <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {temas
                .filter((tema) => tema.group === group)
                .map((tema) => {
                  const Icon = tema.icon;
                  return (
                    <a
                      key={tema.title}
                      href={topicHref(tema)}
                      aria-label={`Ver información y materiales de ${tema.title}`}
                      className="group relative aspect-[4/3] overflow-hidden rounded-card border border-line/20 bg-surface text-left text-white transition-transform duration-300 hover:-translate-y-1 focus-visible:-translate-y-1 motion-reduce:transform-none"
                    >
                      {tema.image ? (
                        <img
                          src={tema.image}
                          alt=""
                          loading="lazy"
                          className="h-full w-full object-cover transition-transform duration-500 group-hover:scale-105 group-focus-visible:scale-105 motion-reduce:transform-none"
                        />
                      ) : (
                        <span className="flex h-full items-center justify-center bg-[rgb(var(--pucv-blue))]">
                          <Icon size={64} strokeWidth={1.2} aria-hidden="true" />
                        </span>
                      )}
                      <span className="absolute inset-0 bg-gradient-to-t from-[#0b1625] via-[#0b1625]/20 to-transparent" />
                      <span className="absolute left-4 top-4 grid size-11 place-items-center rounded-xl border border-white/50 bg-[rgb(var(--pucv-blue))]">
                        <Icon size={23} aria-hidden="true" />
                      </span>
                      <span className="absolute inset-x-0 bottom-0 p-6">
                        <span className="block max-w-[25ch] font-geist text-xl font-medium leading-snug">
                          {tema.title}
                        </span>
                        <span className="mt-3 inline-flex items-center gap-2 text-sm text-white/90">
                          Ver tema y materiales
                        </span>
                      </span>
                    </a>
                  );
                })}
            </div>
          </div>
        ))}
      </div>
    </section>
  );
}
