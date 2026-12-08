import { useEffect, useState } from 'react';
import Header from '@/components/layout/Header';
import HomeHero from '@/features/home/HomeHero';
import TopicList from '@/features/topics/TopicList';
import SchoolSection from '@/features/schools/SchoolSection';
import Footer from '@/components/layout/Footer';
import AccountPanel from '@/features/account/AccountPanel';
import { GoogleDriveProvider } from '@/services/GoogleDriveProvider';
import { SchoolProvider } from '@/features/schools/SchoolProvider';
import { temas, topicSlug } from '@/features/topics/topics';
import { TopicPage } from '@/features/topics/TopicPage';

export default function App() {
  const [dark, setDark] = useState(true);
  const accountPage = window.location.pathname.endsWith('/acceso.html');
  const topicId = accountPage ? null : new URLSearchParams(window.location.search).get('tema');
  const topic = topicId && temas.find((item) => topicSlug(item.title) === topicId);
  useEffect(() => {
    if (topic) document.title = topic.title + ' · CiberEduca';
  }, [topic]);

  useEffect(() => {
    if (localStorage.getItem('cpt-theme') === 'light') setDark(false);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle('light', !dark);
  }, [dark]);

  useEffect(() => {
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: 'instant' });
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    localStorage.setItem('cpt-theme', next ? 'dark' : 'light');
  };

  return (
    <GoogleDriveProvider>
      <SchoolProvider>
        <div>
          <a
            href="#contenido"
            className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[3000] focus:rounded-full focus:bg-cta focus:px-4 focus:py-2 focus:text-cta-fg"
          >
            Saltar al contenido
          </a>
          <Header dark={dark} onToggleTheme={toggleTheme} accountPage={accountPage} />
          <main id="contenido" tabIndex={-1} className="focus:outline-none">
            {accountPage ? (
              <div className="pb-24">
                <section
                  id="top"
                  aria-labelledby="cuenta-titulo"
                  className="mx-auto max-w-[1200px] px-6 pt-10"
                >
                  <h1 id="cuenta-titulo" className="font-geist text-heading font-medium">
                    Tu cuenta en CiberEduca
                  </h1>
                  <p className="mt-4 max-w-[60ch] text-fg2">
                    Inicia sesión para contribuir con materiales y fotografías. Las cuentas
                    administradoras también pueden gestionar los colegios y las autorizaciones.
                  </p>
                </section>
                <AccountPanel />
              </div>
            ) : topicId ? (
              topic ? (
                <TopicPage tema={topic} />
              ) : (
                <section className="mx-auto max-w-[1000px] p-8">
                  <h1 className="text-2xl">Tema no encontrado</h1>
                  <a className="underline" href="./#temas">
                    Ver los temas
                  </a>
                </section>
              )
            ) : (
              <>
                <HomeHero />
                <TopicList />
                <SchoolSection dark={dark} />
              </>
            )}
          </main>
          <Footer />
        </div>
      </SchoolProvider>
    </GoogleDriveProvider>
  );
}
