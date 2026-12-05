import { useEffect, useState } from "react";
import { Navbar } from "./components/Navbar";
import { type ExploreIntent, Overview } from "./components/Overview";
import { InteractiveMap } from "./components/InteractiveMap";
import { CompareAreas } from "./components/CompareAreas";
import { CityInsights } from "./components/CityInsights";
import { ModelEvaluation } from "./components/ModelEvaluation";
import { UniformCellsAnalysis } from "./components/UniformCellsAnalysis";
import { type AppRoute, normalizeRoute } from "./router";

export function App() {
  const [route, setRoute] = useState<AppRoute>(() =>
    normalizeRoute(window.location.pathname)
  );
  const [exploreIntent, setExploreIntent] = useState<ExploreIntent | null>(null);

  useEffect(() => {
    const handlePopState = () => {
      setRoute(normalizeRoute(window.location.pathname));
    };
    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, []);

  const navigate = (nextRoute: AppRoute, intent?: ExploreIntent) => {
    setExploreIntent(nextRoute === "/explore" ? intent ?? null : null);
    if (nextRoute !== route) {
      window.history.pushState(null, "", nextRoute);
      setRoute(nextRoute);
    }
    window.scrollTo({ top: 0 });
  };

  const isViewportLocked =
    route === "/" ||
    route === "/explore" ||
    route === "/compare" ||
    route === "/insights";

  return (
    <div
      className={`${
        isViewportLocked
          ? "min-h-screen lg:h-screen lg:overflow-hidden"
          : "min-h-screen"
      } flex flex-col bg-[#faf5ec] text-[#2f2a24]`}
    >
      <Navbar currentRoute={route} onNavigate={navigate} />

      <main
        className={`flex-1 flex flex-col ${
          isViewportLocked ? "lg:min-h-0" : ""
        }`}
      >
        {route === "/" && <Overview onNavigate={navigate} />}
        {route === "/explore" && (
          <InteractiveMap initialIntent={exploreIntent} />
        )}
        {route === "/compare" && <CompareAreas />}
        {route === "/insights" && <CityInsights />}
        {route === "/research" && (
          <section className="bg-[#faf5ec]">
            <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-12 space-y-12">
              <div className="border-b-2 border-[#d8c9ae] pb-4">
                <h1 className="text-2xl sm:text-3xl font-black text-[#2f2a24]">
                  Research Details
                </h1>
                <p className="text-base text-[#2f2a24] mt-1">
                  Mysuru study boundary is derived from valid satellite pixels.
                </p>
              </div>
              <ModelEvaluation />
              <UniformCellsAnalysis />
            </div>
          </section>
        )}
      </main>

      {route !== "/explore" && route !== "/compare" && (
        <footer className="bg-[#efe5d3] border-t-2 border-[#d8c9ae] shrink-0">
          <div className="max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-wrap items-center justify-between gap-4 text-base">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <p className="font-bold text-[#2f2a24]">
                {route === "/"
                  ? "Mysuru District · March to May 2024"
                  : "Mysuru Urban Heat Explorer · March to May 2024"}
              </p>
              <p className="text-[#2f2a24]">
                Thermal-Optical Remote Sensing for Urban Heat Island (UHI) Identification using XGBoost
              </p>
            </div>
            <a
              href="/research"
              onClick={(e) => {
                e.preventDefault();
                navigate("/research");
              }}
              className={`font-bold underline underline-offset-4 ${
                route === "/research"
                  ? "text-[#b4451f]"
                  : "text-[#2f2a24] hover:text-[#b4451f]"
              }`}
            >
              Research Details
            </a>
          </div>
        </footer>
      )}
    </div>
  );
}

export default App;
