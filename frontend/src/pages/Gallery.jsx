import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

const API_BASE = import.meta.env.VITE_API_URL || "";

function AboutSection() {
  return (
    <section id="about" className="scroll-mt-20 border-y border-[var(--border)]">
      <div className="mx-auto grid max-w-7xl gap-12 px-5 py-16 md:grid-cols-[0.8fr_1.2fr] md:px-10 md:py-24">
        <div>
          <p className="text-[10px] tracking-[0.2em] uppercase text-[var(--accent)]">
            The person behind the lens
          </p>
          <h2 className="font-serif-editorial mt-3 text-4xl font-normal leading-[0.95] sm:text-5xl md:text-6xl">
            About
            <br />
            Patient Baliana<span className="text-[var(--accent)]">.</span>
          </h2>
          <p className="mt-5 text-sm tracking-[0.04em] text-[var(--muted)]">
            Congolese photographer &amp; documentary filmmaker
            <span className="mx-2 text-[var(--accent)]">·</span>
            Based in Kenya
          </p>
          <div className="mt-10 border-l border-[var(--accent)]/60 pl-5">
            <p className="font-serif-editorial max-w-sm text-2xl leading-snug text-[var(--text)]">
              “To challenge perceptions, preserve identity, and honor the resilience of
              communities.”
            </p>
          </div>
        </div>

        <div>
          <div className="space-y-5 text-sm leading-7 text-[var(--muted)]">
            <p>
              I am Patient Baliana, a Congolese photographer and documentary filmmaker based in
              Kenya. My journey into visual storytelling grew from my passion for photography
              and my desire to document the experiences of people whose stories are often
              overlooked.
            </p>
            <p>
              Through photography and film, I focus on refugee communities, education, culture,
              livelihoods, identity and everyday human experiences. Having grown up in a refugee
              community, I understand the importance of telling these stories with honesty,
              dignity and authenticity.
            </p>
            <p>
              My vision is to use visual storytelling to challenge perceptions, preserve
              cultural identity and highlight the resilience, creativity and contributions of
              refugee communities.
            </p>
          </div>

          <div className="mt-10 border-t border-[var(--border)] pt-6">
            <div className="mb-5 flex items-center justify-between gap-4">
              <h3 className="font-serif-editorial text-3xl">Recognition</h3>
              <span className="text-[9px] tracking-[0.15em] uppercase text-[var(--accent)]">
                Selected honors
              </span>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <article className="border border-[var(--border)] bg-[var(--surface)] p-5">
                <p className="text-[9px] tracking-[0.15em] uppercase text-[var(--accent)]">
                  2026 · Film
                </p>
                <h4 className="font-serif-editorial mt-3 text-2xl leading-tight">
                  Best Film in Turkana
                </h4>
                <p className="mt-3 text-xs leading-5 text-[var(--muted)]">
                  <span className="text-[var(--text)]">Beyond Plastic Wind</span>
                  <br />
                  Cinematographer
                </p>
              </article>
              <article className="border border-[var(--border)] bg-[var(--surface)] p-5">
                <p className="text-[9px] tracking-[0.15em] uppercase text-[var(--accent)]">
                  2026 · Photography
                </p>
                <h4 className="font-serif-editorial mt-3 text-2xl leading-tight">
                  UNESCO Silk Road Photo Contest
                </h4>
                <p className="mt-3 text-xs leading-5 text-[var(--muted)]">
                  Culture category
                  <br />
                  <span className="text-[var(--text)]">Shortlisted</span>
                </p>
              </article>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

export default function Gallery({ mediaType = "image" }) {
  const [projects, setProjects] = useState([]);
  const [filter, setFilter] = useState("All");
  const [active, setActive] = useState(null);
  const [activeAlbum, setActiveAlbum] = useState(null);
  const [activeAlbumIndex, setActiveAlbumIndex] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const isFilmPage = mediaType === "video";
  const [activeNav, setActiveNav] = useState(() =>
    window.location.hash === "#about" ? "about" : isFilmPage ? "films" : "photography"
  );

  useEffect(() => {
    function updateActiveNav() {
      setActiveNav(
        window.location.hash === "#about" ? "about" : isFilmPage ? "films" : "photography"
      );
    }
    window.addEventListener("hashchange", updateActiveNav);
    return () => window.removeEventListener("hashchange", updateActiveNav);
  }, [isFilmPage]);

  useEffect(() => {
    let cancelled = false;

    fetch(`${API_BASE}/api/projects`, { cache: "no-store" })
      .then((res) => {
        if (!res.ok) {
          throw new Error(`Gallery request failed with status ${res.status}`);
        }
        return res.json();
      })
      .then((data) => {
        if (!Array.isArray(data)) {
          throw new Error("Gallery response was not a project list");
        }
        if (!cancelled) setProjects(data);
      })
      .catch((err) => {
        console.error("Failed to load gallery:", err.message);
        if (!cancelled) setError(true);
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (!active && !activeAlbum) return undefined;
    function closeOnEscape(event) {
      if (event.key === "Escape") {
        setActive(null);
        setActiveAlbum(null);
      } else if (activeAlbum && event.key === "ArrowLeft") {
        setActiveAlbumIndex((index) => Math.max(0, index - 1));
      } else if (activeAlbum && event.key === "ArrowRight") {
        setActiveAlbumIndex((index) => Math.min(activeAlbum.photos.length - 1, index + 1));
      }
    }
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [active, activeAlbum]);

  const visibleProjects = projects.filter((project) => project.mediaType === mediaType);
  const categories = [
    "All",
    ...new Set(visibleProjects.map((project) => project.category).filter(Boolean)),
  ];
  const filtered =
    filter === "All"
      ? visibleProjects
      : visibleProjects.filter((project) => project.category === filter);
  const albumsByName = new Map();
  filtered.forEach((project) => {
    const albumName = project.album?.trim();
    if (!isFilmPage && albumName) {
      if (!albumsByName.has(albumName)) albumsByName.set(albumName, []);
      albumsByName.get(albumName).push(project);
    }
  });
  const albumEntries = [...albumsByName].map(([name, photos]) => ({
    type: "album",
    name,
    photos,
  }));

  return (
    <div className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/85 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-col items-stretch gap-4 px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:py-4 md:px-10">
          <Link to="/" className="flex items-center gap-3">
            <span className="font-serif-editorial flex size-10 items-center justify-center border border-[var(--accent)]/50 text-xl text-[var(--accent)]">
              B
            </span>
            <span>
              <span className="block text-sm tracking-[0.12em] uppercase">Patient Baliana</span>
              <span className="mt-0.5 block text-[9px] tracking-[0.2em] uppercase text-[var(--muted)]">
                Photography &amp; film
              </span>
            </span>
          </Link>
          <nav className="flex w-full items-center justify-between gap-3 text-[9px] tracking-[0.12em] uppercase text-[var(--muted)] sm:w-auto sm:justify-normal sm:gap-8 sm:text-[10px] sm:tracking-[0.14em]">
            <a
              href={isFilmPage ? "/#about" : "#about"}
              onClick={() => setActiveNav("about")}
              aria-current={activeNav === "about" ? "location" : undefined}
              className={`hidden transition hover:text-[var(--accent)] sm:block ${
                activeNav === "about" ? "text-[var(--accent)]" : ""
              }`}
            >
              About
            </a>
            <a
              href={isFilmPage ? "/#work" : "#work"}
              onClick={() => setActiveNav("photography")}
              aria-current={activeNav === "photography" ? "page" : undefined}
              className={`transition hover:text-[var(--accent)] ${
                activeNav === "photography" ? "text-[var(--accent)]" : ""
              }`}
            >
              Photography
            </a>
            <Link
              to="/films"
              onClick={() => setActiveNav("films")}
              aria-current={activeNav === "films" ? "page" : undefined}
              className={`transition hover:text-[var(--accent)] ${
                activeNav === "films" ? "text-[var(--accent)]" : ""
              }`}
            >
              Films
            </Link>
            <a
              href={isFilmPage ? "/#contact" : "#contact"}
              className="hidden transition hover:text-[var(--accent)] sm:block"
            >
              Contact
            </a>
            <Link
              to="/admin/login"
              className="border border-[var(--border)] px-4 py-2.5 transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
            >
              Admin
            </Link>
          </nav>
        </div>
      </header>

      <section className="mx-auto grid max-w-7xl gap-10 px-5 pb-14 pt-14 md:grid-cols-2 md:items-center md:gap-16 md:px-10 md:pb-20 md:pt-20">
        <div className="py-4 md:py-10">
          <p className="text-[10px] tracking-[0.18em] uppercase text-[var(--accent)]">
            {isFilmPage ? "Documentary filmmaker" : "Photographer & documentary filmmaker"}
          </p>
          <h1 className="font-serif-editorial mt-5 text-6xl font-normal leading-[0.9] md:text-7xl lg:text-8xl">
            Patient
            <br />
            Baliana<span className="text-[var(--accent)]">.</span>
          </h1>
          <p className="mt-6 text-xs tracking-[0.08em] text-[var(--muted)]">
            Congolese · Based in Kenya
          </p>
          <p className="mt-8 max-w-lg text-sm leading-7 text-[var(--muted)] md:text-base">
            {isFilmPage
              ? "I make documentary films about refugee communities, culture and everyday life, telling stories with honesty and dignity."
              : "I photograph the people, culture and everyday life of refugee communities, sharing stories often left out of view."}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-x-6 gap-y-4">
            <a
              href="#work"
              className="border-b border-[var(--accent)] pb-2 text-[10px] tracking-[0.15em] uppercase transition hover:text-[var(--accent)]"
            >
              {isFilmPage ? "View films" : "View photographs"} <span aria-hidden="true">↘</span>
            </a>
            <Link
              to={isFilmPage ? "/" : "/films"}
              className="text-[10px] tracking-[0.15em] uppercase text-[var(--muted)] transition hover:text-[var(--text)]"
            >
              {isFilmPage ? "Photography" : "Documentary films"} <span aria-hidden="true">↗</span>
            </Link>
          </div>
        </div>

        {!isFilmPage && (
          <figure className="relative">
            <div className="relative aspect-[4/5] max-h-[min(72vh,650px)] w-full overflow-hidden border border-[var(--border)] bg-[var(--surface)]">
              <img
                src="/patient-baliana.png"
                alt="Patient Baliana with his camera at a community gathering"
                fetchPriority="high"
                className="absolute inset-0 h-full w-full object-cover object-[center_35%]"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-3 border border-white/15"
              />
            </div>
            <figcaption className="mt-3 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1 border-b border-[var(--border)] pb-3">
              <span className="font-serif-editorial text-lg">Patient Baliana</span>
              <span className="text-[9px] tracking-[0.14em] uppercase text-[var(--muted)]">
                Photographer · Kenya
              </span>
            </figcaption>
          </figure>
        )}
      </section>

      {!isFilmPage && <AboutSection />}

      <main id="work" className="scroll-mt-24 border-t border-[var(--border)]">
        <div className="mx-auto max-w-7xl px-5 pb-20 pt-12 md:px-10 md:pt-16">
          <div className="flex flex-col justify-between gap-7 border-b border-[var(--border)] pb-7 sm:flex-row sm:items-end">
            <div>
              <p className="text-[10px] tracking-[0.2em] uppercase text-[var(--accent)]">
                {isFilmPage ? "Moving image archive" : "A considered collection"}
              </p>
              <h2 className="font-serif-editorial mt-2 text-4xl font-normal md:text-5xl">
                {isFilmPage ? "Films" : "Photography"}
                <span className="text-[var(--accent)]">.</span>
              </h2>
            </div>
            <p className="text-xs text-[var(--muted)]">
              {visibleProjects.length.toString().padStart(2, "0")} works
              <span className="mx-2 text-[var(--accent)]">/</span>
              {isFilmPage ? "Documentary & film" : "Photography"}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 py-6" aria-label="Filter work by category">
            {categories.map((category) => (
              <button
                key={category}
                type="button"
                onClick={() => setFilter(category)}
                aria-pressed={filter === category}
                className={`cursor-pointer border px-4 py-2 text-[9px] tracking-[0.13em] uppercase transition ${
                  filter === category
                    ? "border-[var(--accent)] bg-[var(--accent)] text-[var(--bg)]"
                    : "border-[var(--border)] text-[var(--muted)] hover:border-[var(--accent)]/60 hover:text-[var(--text)]"
                }`}
              >
                {category}
              </button>
            ))}
          </div>

          {loading ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
              {[0, 1, 2, 3, 4, 5].map((item) => (
                <div key={item} className="aspect-[4/3] animate-pulse bg-[var(--surface)]" />
              ))}
            </div>
          ) : error ? (
            <p role="alert" className="border border-red-400/20 bg-red-400/5 px-5 py-6 text-sm text-red-300">
              Could not load the gallery. Please try again later.
            </p>
          ) : filtered.length === 0 ? (
            <div className="border border-dashed border-[var(--border)] px-6 py-20 text-center">
              <p className="font-serif-editorial text-3xl">
                {isFilmPage ? "No films published yet." : "No photographs published yet."}
              </p>
              <p className="mt-2 text-sm text-[var(--muted)]">
                {filter === "All" ? "Check back soon." : "Try another category."}
              </p>
            </div>
          ) : (
            <>
              {!isFilmPage && albumEntries.length > 0 && (
                <section aria-label="Photo albums" className="mb-10">
                  <div className="mb-4 flex items-end justify-between border-b border-[var(--border)] pb-3">
                    <h3 className="font-serif-editorial text-2xl">Photo albums</h3>
                    <span className="text-[9px] tracking-[0.14em] uppercase text-[var(--muted)]">
                      {albumEntries.length} {albumEntries.length === 1 ? "album" : "albums"}
                    </span>
                  </div>
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3">
                    {albumEntries.map((album) => (
                      <article
                        key={album.name}
                        className="group overflow-hidden border border-[var(--border)] bg-[var(--surface)]"
                      >
                        <button
                          type="button"
                          onClick={() => {
                            setActive(null);
                            setActiveAlbum(album);
                            setActiveAlbumIndex(0);
                          }}
                          aria-label={`Open ${album.name} album, ${album.photos.length} photos`}
                          className="block w-full cursor-pointer text-left"
                        >
                          <span className="relative block aspect-[4/3] overflow-hidden bg-black">
                            <img
                              src={album.photos[0].mediaUrl}
                              alt=""
                              loading="lazy"
                              className="h-full w-full object-cover transition duration-700 group-hover:scale-[1.04]"
                            />
                            <span className="absolute inset-0 bg-gradient-to-t from-black/85 via-black/10 to-transparent" />
                            <span className="absolute left-3 top-3 border border-white/25 bg-black/45 px-2.5 py-1 text-[8px] tracking-[0.15em] uppercase text-white">
                              Album
                            </span>
                            <span className="absolute inset-x-4 bottom-4">
                              <span className="font-serif-editorial block break-words text-xl text-white sm:text-2xl">
                                {album.name}
                              </span>
                              <span className="mt-1 block text-[9px] tracking-[0.12em] uppercase text-white/70">
                                {album.photos.length}{" "}
                                {album.photos.length === 1 ? "photograph" : "photographs"}
                                <span className="ml-2 text-[var(--accent)]">· Open album →</span>
                              </span>
                            </span>
                          </span>
                        </button>
                      </article>
                    ))}
                  </div>
                </section>
              )}

              <div
                className={
                  isFilmPage
                    ? "grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-5 lg:grid-cols-3"
                    : "columns-1 gap-5 space-y-5 sm:columns-2 lg:columns-3"
                }
              >
                {filtered
                  .filter((item) => isFilmPage || !item.album?.trim())
                  .map((item) => (
                    <article
                      key={item._id}
                      className={`group overflow-hidden bg-[var(--surface)] animate-fade-up ${
                        isFilmPage ? "" : "mb-5 break-inside-avoid"
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setActive(item)}
                        aria-label={`${isFilmPage ? "Watch" : "View"} ${item.title}${item.category ? `, ${item.category}` : ""}`}
                        className="block w-full cursor-pointer text-left"
                      >
                        <span className="relative block overflow-hidden bg-black">
                          {item.mediaType === "video" ? (
                            <video
                              src={item.mediaUrl}
                              muted
                              loop
                              playsInline
                              preload="metadata"
                              className="aspect-[4/3] w-full object-cover transition duration-700 group-hover:scale-[1.025]"
                            />
                          ) : (
                            <img
                              src={item.mediaUrl}
                              alt=""
                              loading="lazy"
                              className="w-full object-cover transition duration-700 group-hover:scale-[1.025]"
                            />
                          )}
                          <span className="absolute right-3 top-3 border border-white/20 bg-black/55 px-2.5 py-1 text-[9px] tracking-[0.15em] uppercase text-white/90">
                            {item.mediaType === "video" ? "Film" : "Photo"}
                          </span>
                          <span className="absolute inset-0 flex items-center justify-center bg-black/0 transition group-hover:bg-black/15">
                            <span className="translate-y-2 border border-white/50 bg-black/45 px-4 py-2 text-[8px] tracking-[0.12em] uppercase text-white opacity-100 transition group-hover:translate-y-0 group-hover:border-[var(--accent)] sm:text-[9px]">
                              {isFilmPage ? "▶ Watch film" : "View image"}
                            </span>
                          </span>
                        </span>
                        <span className="flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1 border-b border-[var(--border)] px-3 py-3.5">
                          <span className="font-serif-editorial min-w-0 flex-1 break-words text-lg text-[var(--text)]">
                            {item.title}
                          </span>
                          <span className="text-[9px] tracking-[0.13em] uppercase text-[var(--muted)]">
                            {item.category}
                          </span>
                        </span>
                      </button>
                    </article>
                  ))}
              </div>
            </>
          )}
        </div>
      </main>

      {activeAlbum && (
        <div
          onClick={() => setActiveAlbum(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-4 backdrop-blur-sm sm:p-8"
        >
          <button
            type="button"
            onClick={() => setActiveAlbum(null)}
            className="absolute right-5 top-5 border border-white/15 px-4 py-2.5 text-[9px] tracking-[0.15em] uppercase text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] sm:right-8 sm:top-8"
          >
            Close <span aria-hidden="true" className="ml-2">×</span>
          </button>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={`${activeAlbum.name} photo album`}
            onClick={(event) => event.stopPropagation()}
            className="mt-8 flex max-h-[90vh] w-full max-w-6xl flex-col items-center overflow-y-auto"
          >
            <div className="mb-4 flex w-full items-center justify-between gap-4">
              <div className="min-w-0">
                <p className="text-[9px] tracking-[0.15em] uppercase text-[var(--accent)]">
                  Photo album
                </p>
                <h2 className="font-serif-editorial break-words text-2xl sm:text-3xl">
                  {activeAlbum.name}
                </h2>
              </div>
              <span className="shrink-0 text-xs text-[var(--muted)]">
                {String(activeAlbumIndex + 1).padStart(2, "0")} /{" "}
                {String(activeAlbum.photos.length).padStart(2, "0")}
              </span>
            </div>

            <img
              src={activeAlbum.photos[activeAlbumIndex].mediaUrl}
              alt={activeAlbum.photos[activeAlbumIndex].title}
              className="max-h-[55vh] w-full object-contain sm:max-h-[70vh]"
            />

            <div className="mt-4 flex w-full flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <button
                type="button"
                onClick={() => setActiveAlbumIndex((index) => Math.max(0, index - 1))}
                disabled={activeAlbumIndex === 0}
                className="w-fit border border-[var(--border)] px-4 py-2.5 text-[9px] tracking-[0.12em] uppercase text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-30"
              >
                ← Previous
              </button>
              <div className="min-w-0 text-center">
                <h3 className="font-serif-editorial break-words text-xl">
                  {activeAlbum.photos[activeAlbumIndex].title}
                </h3>
                {activeAlbum.photos[activeAlbumIndex].description && (
                  <p className="mt-1 max-w-xl break-words whitespace-normal text-xs leading-relaxed text-[var(--muted)]">
                    {activeAlbum.photos[activeAlbumIndex].description}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={() =>
                  setActiveAlbumIndex((index) =>
                    Math.min(activeAlbum.photos.length - 1, index + 1)
                  )
                }
                disabled={activeAlbumIndex === activeAlbum.photos.length - 1}
                className="w-fit self-end border border-[var(--border)] px-4 py-2.5 text-[9px] tracking-[0.12em] uppercase text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:cursor-not-allowed disabled:opacity-30 sm:self-auto"
              >
                Next →
              </button>
            </div>
          </div>
        </div>
      )}

      {active && (
        <div
          onClick={() => setActive(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-4 backdrop-blur-sm sm:p-8"
        >
          <button
            type="button"
            onClick={() => setActive(null)}
            className="absolute right-5 top-5 cursor-pointer border border-white/15 px-4 py-2.5 text-[9px] tracking-[0.15em] uppercase text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] sm:right-8 sm:top-8"
          >
            Close <span aria-hidden="true" className="ml-2">×</span>
          </button>

          <div
            role="dialog"
            aria-modal="true"
            aria-label={active.title}
            onClick={(event) => event.stopPropagation()}
            className="mt-8 flex max-h-[90vh] w-full max-w-[96vw] flex-col items-center overflow-y-auto"
          >
            {active.mediaType === "video" ? (
              <video
                src={active.mediaUrl}
                controls
                autoPlay
                className="max-h-[65vh] w-full object-contain sm:max-h-[82vh]"
              />
            ) : (
              <img
                src={active.mediaUrl}
                alt={active.title}
                className="max-h-[65vh] w-full object-contain sm:max-h-[82vh]"
              />
            )}

            <div className="mt-5 text-center">
              <p className="text-[9px] tracking-[0.17em] uppercase text-[var(--accent)]">
                {active.category}
              </p>
              <h2 className="font-serif-editorial mt-1 break-words text-3xl">{active.title}</h2>
              {active.description && (
                <p className="mt-2 max-w-xl break-words text-xs leading-relaxed text-[var(--muted)]">
                  {active.description}
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      <section id="contact" className="scroll-mt-20 border-t border-[var(--border)]">
        <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 py-16 md:flex-row md:items-end md:justify-between md:px-10 md:py-20">
          <div>
            <p className="text-[10px] tracking-[0.2em] uppercase text-[var(--accent)]">
              Contact
            </p>
            <h2 className="font-serif-editorial mt-3 text-3xl font-normal sm:text-5xl md:text-6xl">
              Have a story to tell?
            </h2>
            <p className="mt-4 max-w-xl text-sm leading-7 text-[var(--muted)]">
              For commissions, collaborations, or documentary projects, get in touch.
            </p>
          </div>
          <a
            href="mailto:Patientbaliana2@gmail.com?subject=Project%20inquiry"
            className="w-fit border-b border-[var(--accent)] pb-2 text-sm text-[var(--text)] transition hover:text-[var(--accent)]"
          >
            Patientbaliana2@gmail.com <span aria-hidden="true">↗</span>
          </a>
        </div>
      </section>

      <footer className="border-t border-[var(--border)]">
        <div className="mx-auto flex max-w-7xl flex-col gap-3 px-5 py-6 text-[9px] tracking-[0.12em] uppercase text-[var(--muted)] sm:flex-row sm:items-center sm:justify-between md:px-10">
          <span className="tracking-[0.2em] text-[var(--text)]">Baliana Studio</span>
          <span>Thoughtfully made · Always remembered</span>
          <span className="flex gap-4">
            <a
              href="https://www.instagram.com/patient_art_06?jplx=c3JlbnpyZzJsdnln"
              target="_blank"
              rel="noreferrer"
              aria-label="Instagram profile"
              title="Instagram"
              className="transition hover:text-[var(--accent)]"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.6"
                className="size-5"
              >
                <rect x="3" y="3" width="18" height="18" rx="5" />
                <circle cx="12" cy="12" r="4" />
                <circle cx="18" cy="6.5" r="0.75" fill="currentColor" stroke="none" />
              </svg>
            </a>
            <a
              href="https://www.linkedin.com/in/patient-baliana-77503a369?utm_source=share_via&utm_content=profile&utm_medium=member_android"
              target="_blank"
              rel="noreferrer"
              aria-label="LinkedIn profile"
              title="LinkedIn"
              className="transition hover:text-[var(--accent)]"
            >
              <svg
                aria-hidden="true"
                viewBox="0 0 24 24"
                fill="currentColor"
                className="size-5"
              >
                <path d="M19 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V5a2 2 0 0 0-2-2ZM8.34 18H5.67V9.4h2.67ZM7 8.23a1.55 1.55 0 1 1 0-3.1 1.55 1.55 0 0 1 0 3.1ZM18.33 18h-2.66v-4.18c0-1-.02-2.28-1.39-2.28-1.39 0-1.6 1.08-1.6 2.2V18h-2.67V9.4h2.56v1.17h.04a2.8 2.8 0 0 1 2.51-1.38c2.69 0 3.21 1.77 3.21 4.07Z" />
              </svg>
            </a>
          </span>
        </div>
      </footer>
    </div>
  );
}
