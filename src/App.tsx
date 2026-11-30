import { useEffect, useState } from "react";
import Header from "@/components/Header";
import Hero from "@/components/Hero";
import TemasSection from "@/components/TemasSection";
import SchoolsSection from "@/components/SchoolsSection";
import Footer from "@/components/Footer";
import DriveAccount from "@/components/DriveAccount";
import { DriveProvider } from "@/lib/drive";

export default function App() {
  const [dark, setDark] = useState(true);
  const accountPage = window.location.pathname.endsWith("/acceso.html");

  useEffect(() => {
    if (localStorage.getItem("cpt-theme") === "light") setDark(false);
  }, []);

  useEffect(() => {
    document.documentElement.classList.toggle("light", !dark);
  }, [dark]);

  useEffect(() => {
    document.getElementById(window.location.hash.slice(1))?.scrollIntoView({ behavior: "instant" });
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    localStorage.setItem("cpt-theme", next ? "dark" : "light");
  };

  return (
    <DriveProvider>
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
              <section id="top" aria-labelledby="cuenta-titulo" className="mx-auto max-w-[1200px] px-6 pt-64 sm:pt-48">
                <h1 id="cuenta-titulo" className="font-geist text-heading font-medium">Tu cuenta en CiberEduca</h1>
                <p className="mt-4 max-w-[60ch] text-fg2">
                  Inicia sesión para contribuir con materiales y fotografías. Las cuentas administradoras también pueden gestionar las autorizaciones.
                </p>
              </section>
              <DriveAccount />
            </div>
          ) : (
            <>
              <Hero />
              <TemasSection />
              <SchoolsSection dark={dark} />
            </>
          )}
        </main>
        <Footer />
      </div>
    </DriveProvider>
  );
}
