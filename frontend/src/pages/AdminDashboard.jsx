import { useCallback, useEffect, useState } from "react";
import { Link, Navigate, useNavigate } from "react-router-dom";

const API_BASE = import.meta.env.VITE_API_URL || "";

async function fetchProjects(signal) {
  const response = await fetch(`${API_BASE}/api/projects`, {
    signal,
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok) {
    throw new Error(data.message || "Could not load projects");
  }
  if (!Array.isArray(data)) {
    throw new Error("The projects response was not a list");
  }
  return data;
}

export default function AdminDashboard() {
  const navigate = useNavigate();
  const token = localStorage.getItem("baliana_token");
  const [admin] = useState(() => JSON.parse(localStorage.getItem("baliana_admin") || "{}"));
  const [projects, setProjects] = useState([]);
  const [loadingProjects, setLoadingProjects] = useState(true);
  const [projectsError, setProjectsError] = useState("");
  const [formError, setFormError] = useState("");
  const [notice, setNotice] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [publishedProject, setPublishedProject] = useState(null);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [passwordBusy, setPasswordBusy] = useState(false);
  const [passwordError, setPasswordError] = useState("");
  const [passwordNotice, setPasswordNotice] = useState("");
  const [activeVideo, setActiveVideo] = useState(null);
  const [uploadKind, setUploadKind] = useState("");
  const [isUploadOpen, setIsUploadOpen] = useState(false);
  const imageCount = projects.filter((project) => project.mediaType !== "video").length;
  const videoCount = projects.length - imageCount;
  const albums = [
    ...new Set(
      projects
        .filter((project) => project.mediaType !== "video" && project.album)
        .map((project) => project.album.trim())
        .filter(Boolean)
    ),
  ];

  useEffect(() => {
    if (!isUploadOpen && !publishedProject && !settingsOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    function closeOnEscape(event) {
      if (event.key === "Escape" && !submitting && !passwordBusy) {
        setIsUploadOpen(false);
        setPublishedProject(null);
        setSettingsOpen(false);
      }
    }

    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [isUploadOpen, publishedProject, settingsOpen, submitting, passwordBusy]);

  const loadProjects = useCallback(async () => {
    try {
      const data = await fetchProjects();
      setProjectsError("");
      setProjects(data);
    } catch (err) {
      setProjectsError(err.message || "Could not load projects");
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchProjects(controller.signal)
      .then((data) => {
        setProjectsError("");
        setProjects(data);
      })
      .catch((err) => {
        if (err.name !== "AbortError") {
          setProjectsError(err.message || "Could not load projects");
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingProjects(false);
      });
    return () => controller.abort();
  }, []);

  if (!token) {
    return <Navigate to="/admin/login" replace />;
  }

  function handleLogout() {
    localStorage.removeItem("baliana_token");
    localStorage.removeItem("baliana_admin");
    navigate("/admin/login", { replace: true });
  }

  async function handleUpload(event) {
    event.preventDefault();
    setFormError("");
    setNotice("");
    setUploadProgress(0);
    setSubmitting(true);
    const form = event.currentTarget;

    try {
      const files = Array.from(form.querySelector('input[name="media"]').files);
      if (files.length === 0) {
        throw new Error("Choose at least one image or video to upload.");
      }
      if (files.length > 20) {
        throw new Error("You can upload up to 20 photos at once.");
      }
      if (files.some((file) => file.size > 100 * 1024 * 1024)) {
        throw new Error("Each media file must be 100 MB or smaller.");
      }
      if (files.some((file) => !file.type.startsWith("image/") && !file.type.startsWith("video/"))) {
        throw new Error("Choose valid image or video files.");
      }
      if (files.length > 1 && files.some((file) => !file.type.startsWith("image/"))) {
        throw new Error("Upload either one video or multiple photos, not both.");
      }
      const result = await new Promise((resolve, reject) => {
        const request = new XMLHttpRequest();
        request.open("POST", `${API_BASE}/api/projects`);
        request.setRequestHeader("Authorization", `Bearer ${token}`);
        request.upload.addEventListener("progress", (progressEvent) => {
          if (progressEvent.lengthComputable) {
            setUploadProgress(Math.round((progressEvent.loaded / progressEvent.total) * 100));
          }
        });
        request.addEventListener("load", () => {
          let responseData;
          try {
            responseData = JSON.parse(request.responseText);
          } catch {
            reject(new Error("The server returned an invalid upload response."));
            return;
          }
          resolve({ status: request.status, data: responseData });
        });
        request.addEventListener("error", () => {
          reject(new TypeError("Upload was interrupted. Check your connection and try again."));
        });
        request.addEventListener("abort", () => {
          reject(new Error("Upload was canceled."));
        });
        request.send(new FormData(form));
      });

      if (result.status === 401) {
        handleLogout();
        return;
      }
      if (result.status < 200 || result.status >= 300) {
        throw new Error(result.data.message || "Project upload failed");
      }

      const uploadedProjects = Array.isArray(result.data) ? result.data : [result.data];
      if (uploadedProjects.length === 0 || uploadedProjects.some((project) => !project?._id)) {
        throw new Error("The server returned an invalid upload response.");
      }

      form.reset();
      setUploadKind("");
      setProjects((current) => [
        ...uploadedProjects,
        ...current.filter(
          (project) => !uploadedProjects.some((uploaded) => uploaded._id === project._id)
        ),
      ]);
      setIsUploadOpen(false);
      setPublishedProject({
        ...uploadedProjects[0],
        uploadedCount: uploadedProjects.length,
      });
    } catch (err) {
      setFormError(
        err instanceof TypeError
          ? "Upload was interrupted. Check your connection and try again."
          : err.message || "Could not upload the project"
      );
    } finally {
      setSubmitting(false);
      setUploadProgress(0);
    }
  }

  async function handleChangePassword(event) {
    event.preventDefault();
    setPasswordError("");
    setPasswordNotice("");
    setPasswordBusy(true);

    const form = event.currentTarget;
    const formData = new FormData(form);
    const currentPassword = formData.get("currentPassword");
    const newPassword = formData.get("newPassword");
    const confirmPassword = formData.get("confirmPassword");

    if (newPassword !== confirmPassword) {
      setPasswordError("New password and confirmation do not match.");
      setPasswordBusy(false);
      return;
    }

    try {
      const response = await fetch(`${API_BASE}/api/auth/change-password`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ currentPassword, newPassword }),
      });
      const data = await response.json();

      if (response.status === 401) {
        handleLogout();
        return;
      }
      if (!response.ok) {
        throw new Error(data.message || "Could not change password");
      }

      form.reset();
      setPasswordNotice("Your password has been changed.");
    } catch (err) {
      setPasswordError(
        err instanceof TypeError
          ? "Could not reach the server. Check your connection and try again."
          : err.message || "Could not change password"
      );
    } finally {
      setPasswordBusy(false);
    }
  }

  async function handleDelete(project) {
    if (!window.confirm(`Delete "${project.title}"? This also removes its media from Cloudinary.`)) {
      return;
    }

    setFormError("");
    setNotice("");
    try {
      const response = await fetch(`${API_BASE}/api/projects/${project._id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      const data = await response.json();

      if (response.status === 401) {
        handleLogout();
        return;
      }
      if (!response.ok) {
        throw new Error(data.message || "Project deletion failed");
      }

      setNotice("Project deleted.");
      await loadProjects();
    } catch (err) {
      setFormError(err.message || "Could not delete the project");
    }
  }

  return (
    <main className="min-h-screen bg-[var(--bg)] text-[var(--text)]">
      <header className="sticky top-0 z-30 border-b border-[var(--border)] bg-[var(--bg)]/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-7xl flex-col items-stretch gap-4 px-5 py-3 sm:flex-row sm:items-center sm:justify-between sm:py-4 md:px-10">
          <Link to="/" className="flex items-center gap-3">
            <span className="font-serif-editorial flex size-10 items-center justify-center border border-[var(--accent)]/50 text-xl text-[var(--accent)]">
              B
            </span>
            <span>
              <span className="block text-sm tracking-[0.12em] uppercase">Patient Baliana</span>
              <span className="mt-0.5 block text-[9px] tracking-[0.2em] uppercase text-[var(--muted)]">
                Studio management
              </span>
            </span>
          </Link>
          <nav className="flex w-full items-center justify-between gap-3 sm:w-auto sm:justify-normal sm:gap-7">
            <button
              type="button"
              onClick={() => setIsUploadOpen(true)}
              className="hidden text-xs text-[var(--muted)] transition hover:text-[var(--text)] sm:block"
            >
              New upload
            </button>
            <a
              href="#portfolio"
              className="hidden text-xs text-[var(--muted)] transition hover:text-[var(--text)] sm:block"
            >
              Portfolio
            </a>
            <button
              type="button"
              onClick={() => {
                setPasswordError("");
                setPasswordNotice("");
                setSettingsOpen(true);
              }}
              className="text-xs text-[var(--muted)] transition hover:text-[var(--accent)]"
            >
              Settings
            </button>
            <Link
              to="/"
              className="hidden border border-[var(--border)] px-4 py-2 text-[10px] tracking-[0.12em] uppercase transition hover:border-[var(--accent)] hover:text-[var(--accent)] sm:block"
            >
              View site
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="border border-[var(--border)] px-4 py-2 text-[10px] tracking-[0.12em] uppercase text-[var(--muted)] transition hover:border-red-400/50 hover:text-red-300"
            >
              Sign out
            </button>
          </nav>
        </div>
      </header>

      <div className="mx-auto max-w-7xl px-5 pb-20 md:px-10">
        <section className="flex flex-col justify-between gap-8 py-12 md:flex-row md:items-end md:py-16">
          <div>
            <p className="flex items-center gap-2 text-[10px] tracking-[0.2em] uppercase text-[var(--accent)]">
              <span className="size-1.5 rounded-full bg-[var(--accent)]" />
              Studio Admin
            </p>
            <h1 className="font-serif-editorial mt-4 text-4xl font-normal leading-none sm:text-5xl md:text-7xl">
              Good morning<span className="text-[var(--accent)]">.</span>
            </h1>
            <p className="mt-4 text-sm text-[var(--muted)]">
              Your creative space, all in one place
              {admin.email ? ` · ${admin.email}` : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setFormError("");
              setNotice("");
              setIsUploadOpen(true);
            }}
            className="inline-flex w-fit items-center gap-3 bg-[var(--accent)] px-5 py-3 text-[10px] font-medium tracking-[0.14em] uppercase text-[var(--bg)] transition hover:bg-[#d7bb86]"
          >
            <span className="text-lg leading-none">+</span>
            Add new work
          </button>
        </section>

        <section aria-label="Portfolio overview" className="grid gap-3 sm:grid-cols-3">
          {[
            { label: "Published works", value: projects.length, detail: "Across your portfolio" },
            { label: "Photography", value: imageCount, detail: "Image projects" },
            { label: "Motion", value: videoCount, detail: "Film projects" },
          ].map((stat, index) => (
            <article
              key={stat.label}
              className="flex items-end justify-between border border-[var(--border)] bg-[var(--surface)] p-5 md:p-6"
            >
              <div>
                <p className="text-[10px] tracking-[0.15em] uppercase text-[var(--muted)]">
                  {stat.label}
                </p>
                <p className="font-serif-editorial mt-4 text-4xl leading-none">{stat.value}</p>
              </div>
              <span className="text-right text-[10px] text-[var(--muted)]">
                0{index + 1}
                <span className="mt-1 block">{stat.detail}</span>
              </span>
            </article>
          ))}
        </section>

        {settingsOpen && (
          <div
            onClick={() => {
              if (!passwordBusy) setSettingsOpen(false);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="settings-title"
              onClick={(event) => event.stopPropagation()}
              className="max-h-[90vh] w-full max-w-lg overflow-y-auto border border-[var(--border)] bg-[var(--bg)] p-6 shadow-2xl sm:p-8"
            >
              <div className="mb-6 flex items-start justify-between gap-4 border-b border-[var(--border)] pb-5">
                <div>
                  <p className="text-[9px] tracking-[0.17em] uppercase text-[var(--accent)]">
                    Account security
                  </p>
                  <h2 id="settings-title" className="font-serif-editorial mt-2 text-3xl">
                    Admin settings
                  </h2>
                  <p className="mt-2 text-xs text-[var(--muted)]">
                    Change the password for {admin.email || "your admin account"}.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setSettingsOpen(false)}
                  disabled={passwordBusy}
                  aria-label="Close settings"
                  className="border border-[var(--border)] px-3 py-2 text-xs text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-40"
                >
                  ×
                </button>
              </div>

              <form onSubmit={handleChangePassword} className="space-y-4">
                <label className="block text-[10px] tracking-[0.12em] uppercase text-[var(--muted)]">
                  Current password
                  <input
                    name="currentPassword"
                    type="password"
                    autoComplete="current-password"
                    required
                    className="mt-2 w-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3 text-sm normal-case text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
                  />
                </label>
                <label className="block text-[10px] tracking-[0.12em] uppercase text-[var(--muted)]">
                  New password
                  <input
                    name="newPassword"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    className="mt-2 w-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3 text-sm normal-case text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
                  />
                  <span className="mt-1 block text-[10px] normal-case tracking-normal">
                    Use at least 8 characters.
                  </span>
                </label>
                <label className="block text-[10px] tracking-[0.12em] uppercase text-[var(--muted)]">
                  Confirm new password
                  <input
                    name="confirmPassword"
                    type="password"
                    autoComplete="new-password"
                    minLength={8}
                    required
                    className="mt-2 w-full border border-[var(--border)] bg-[var(--surface)] px-3.5 py-3 text-sm normal-case text-[var(--text)] outline-none transition focus:border-[var(--accent)]"
                  />
                </label>

                {passwordError && (
                  <p role="alert" className="border border-red-400/20 bg-red-400/5 px-4 py-3 text-sm text-red-300">
                    {passwordError}
                  </p>
                )}
                {passwordNotice && (
                  <p role="status" className="border border-[var(--accent)]/20 bg-[var(--accent)]/5 px-4 py-3 text-sm text-[var(--accent)]">
                    {passwordNotice}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={passwordBusy}
                  className="w-full bg-[var(--accent)] px-5 py-3 text-[10px] font-medium tracking-[0.14em] uppercase text-[var(--bg)] transition hover:bg-[#d7bb86] disabled:cursor-wait disabled:opacity-50"
                >
                  {passwordBusy ? "Updating password…" : "Change password"}
                </button>
              </form>
            </section>
          </div>
        )}

        {isUploadOpen && (
          <div
            onClick={() => {
              if (!submitting) setIsUploadOpen(false);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm sm:p-8"
          >
            <section
              id="upload"
              role="dialog"
              aria-modal="true"
              aria-labelledby="upload-title"
              onClick={(event) => event.stopPropagation()}
              className="relative max-h-[90vh] w-full max-w-5xl overflow-y-auto border border-[var(--border)] bg-[var(--bg)] p-5 shadow-2xl sm:p-8"
            >
              <div className="mb-5 flex justify-end">
                <button
                  type="button"
                  onClick={() => setIsUploadOpen(false)}
                  disabled={submitting}
                  aria-label="Close upload dialog"
                  className="border border-[var(--border)] px-3 py-2 text-xs text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] disabled:opacity-40"
                >
                  Close ×
                </button>
              </div>
          <div className="grid gap-8 lg:grid-cols-[0.75fr_1.25fr] lg:gap-16">
            <div className="pt-2">
              <p className="text-[10px] tracking-[0.2em] uppercase text-[var(--accent)]">
                Share something new
              </p>
              <h2 id="upload-title" className="font-serif-editorial mt-3 text-4xl font-normal md:text-5xl">
                Add to your story.
              </h2>
              <p className="mt-4 max-w-sm text-sm leading-6 text-[var(--muted)]">
                Upload a photograph or film to publish it in your portfolio. Keep each detail
                simple; you can always refine it later.
              </p>
              <div className="mt-8 border-l border-[var(--accent)]/50 pl-4 text-xs leading-5 text-[var(--muted)]">
                Images and videos accepted
                <span className="mt-1 block text-[var(--text)]">Maximum file size · 100 MB</span>
              </div>
            </div>

            <form
              onSubmit={handleUpload}
              className="border border-[var(--border)] bg-[var(--surface)] p-5 sm:p-7"
            >
              <div className="mb-6 flex items-center justify-between border-b border-[var(--border)] pb-4">
                <h3 className="font-serif-editorial text-2xl">New project</h3>
                <span className="text-[9px] tracking-[0.15em] uppercase text-[var(--muted)]">
                  Required fields marked *
                </span>
              </div>
              <div className="grid gap-5 sm:grid-cols-2">
                <label className="text-[10px] tracking-[0.12em] uppercase text-[var(--muted)]">
                  Project title
                  <input
                    name="title"
                    type="text"
                    maxLength={160}
                    placeholder="Untitled"
                    className="mt-2 w-full border border-[var(--border)] bg-[var(--bg)] px-3.5 py-3 text-sm normal-case text-[var(--text)] outline-none transition placeholder:text-white/25 focus:border-[var(--accent)]"
                  />
                </label>
                <label className="text-[10px] tracking-[0.12em] uppercase text-[var(--muted)]">
                  Category
                  <input
                    name="category"
                    type="text"
                    maxLength={80}
                    placeholder="Portrait, editorial…"
                    className="mt-2 w-full border border-[var(--border)] bg-[var(--bg)] px-3.5 py-3 text-sm normal-case text-[var(--text)] outline-none transition placeholder:text-white/25 focus:border-[var(--accent)]"
                  />
                </label>
                {uploadKind !== "video" && (
                  <label className="text-[10px] tracking-[0.12em] uppercase text-[var(--muted)] sm:col-span-2">
                    Photo album <span className="normal-case tracking-normal">(optional)</span>
                    <input
                      name="album"
                      type="text"
                      list="photo-albums"
                      maxLength={80}
                      placeholder="Choose an album or type a new name"
                      className="mt-2 w-full border border-[var(--border)] bg-[var(--bg)] px-3.5 py-3 text-sm normal-case text-[var(--text)] outline-none transition placeholder:text-white/25 focus:border-[var(--accent)]"
                    />
                    <datalist id="photo-albums">
                      {albums.map((album) => (
                        <option key={album} value={album} />
                      ))}
                    </datalist>
                    <span className="mt-2 block text-[10px] normal-case tracking-normal text-[var(--muted)]">
                      Optional. Add an album name to group photos, or leave it blank for individual photos.
                    </span>
                  </label>
                )}
                <label className="text-[10px] tracking-[0.12em] uppercase text-[var(--muted)] sm:col-span-2">
                  Caption / description <span className="normal-case tracking-normal">(optional)</span>
                  <textarea
                    name="description"
                    rows={3}
                    maxLength={2000}
                    placeholder="A little context for this work…"
                    className="mt-2 w-full resize-y border border-[var(--border)] bg-[var(--bg)] px-3.5 py-3 text-sm normal-case text-[var(--text)] outline-none transition placeholder:text-white/25 focus:border-[var(--accent)]"
                  />
                </label>
                <label className="text-[10px] tracking-[0.12em] uppercase text-[var(--muted)] sm:col-span-2">
                  Photo or video *
                  <input
                    name="media"
                    type="file"
                    accept="image/*,video/*"
                    multiple
                    required
                    onChange={(event) => {
                      const files = Array.from(event.target.files);
                      setFormError("");
                      setUploadKind(
                        files.length > 1
                          ? "photos"
                          : files[0]
                            ? (files[0].type.startsWith("video/") ? "video" : "photo")
                            : ""
                      );
                    }}
                    className="mt-2 block w-full cursor-pointer border border-dashed border-[var(--border)] bg-[var(--bg)] px-3 py-3 text-xs normal-case text-[var(--muted)] transition file:mr-4 file:border-0 file:bg-[var(--accent)] file:px-3 file:py-2 file:text-[10px] file:font-medium file:tracking-[0.1em] file:uppercase file:text-[var(--bg)] hover:border-[var(--accent)]/60"
                  />
                  <span className="mt-2 block text-[10px] normal-case tracking-normal text-[var(--muted)]">
                    {uploadKind === "video"
                      ? "Video detected — this will be published under Films."
                      : uploadKind === "photos"
                        ? "Multiple photos selected — they will all be added to one album (up to 20 photos)."
                        : uploadKind === "photo"
                        ? "Photo detected — this will be published under Photography."
                        : "Select one video or up to 20 photos. Videos are published under Films."}
                  </span>
                </label>
              </div>

              {formError && (
                <p role="alert" className="mt-4 border border-red-400/20 bg-red-400/5 px-4 py-3 text-sm text-red-300">
                  {formError}
                </p>
              )}
              {notice && (
                <p role="status" className="mt-4 border border-[var(--accent)]/20 bg-[var(--accent)]/5 px-4 py-3 text-sm text-[var(--accent)]">
                  {notice}
                </p>
              )}

              {submitting && (
                <div className="mt-5" aria-live="polite">
                  <div className="mb-2 flex items-center justify-between text-[10px] tracking-[0.1em] uppercase">
                    <span className="text-[var(--muted)]">
                      {uploadProgress === 100 ? "Finishing publication…" : "Uploading media…"}
                    </span>
                    <span className="text-[var(--accent)]">{uploadProgress}%</span>
                  </div>
                  <div
                    role="progressbar"
                    aria-label="Media upload progress"
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={uploadProgress}
                    className="h-1.5 w-full overflow-hidden bg-[var(--border)]"
                  >
                    <div
                      className="h-full bg-[var(--accent)] transition-[width] duration-200"
                      style={{ width: `${uploadProgress}%` }}
                    />
                  </div>
                  {uploadProgress === 100 && (
                    <p className="mt-2 text-[10px] text-[var(--muted)]">
                      File sent. Waiting for the server to finish publishing it.
                    </p>
                  )}
                </div>
              )}

              <div className="mt-6 flex flex-col-reverse gap-3 border-t border-[var(--border)] pt-5 sm:flex-row sm:items-center sm:justify-between">
                <span className="text-[10px] text-[var(--muted)]">Your work appears on the live portfolio.</span>
                <button
                  type="submit"
                  disabled={submitting}
                  className="bg-[var(--accent)] px-5 py-3 text-[10px] font-medium tracking-[0.14em] uppercase text-[var(--bg)] transition hover:bg-[#d7bb86] disabled:cursor-wait disabled:opacity-50"
                >
                  {submitting ? "Uploading…" : "Publish project"}
                </button>
              </div>
            </form>
          </div>
            </section>
          </div>
        )}

        {publishedProject && (
          <div
            onClick={() => setPublishedProject(null)}
            className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="publish-success-title"
              onClick={(event) => event.stopPropagation()}
              className="max-h-[90vh] w-full max-w-md overflow-y-auto border border-[var(--accent)]/30 bg-[var(--surface)] p-7 text-center shadow-2xl sm:p-9"
            >
              <span className="mx-auto flex size-12 items-center justify-center rounded-full border border-[var(--accent)]/50 text-xl text-[var(--accent)]">
                ✓
              </span>
              <p className="mt-5 text-[9px] tracking-[0.18em] uppercase text-[var(--accent)]">
                Published successfully
              </p>
              <h2 id="publish-success-title" className="font-serif-editorial mt-2 text-3xl">
                Your work is live.
              </h2>
              <p className="mt-3 text-sm text-[var(--muted)]">
                {publishedProject.uploadedCount > 1
                  ? publishedProject.album
                    ? `${publishedProject.uploadedCount} photos are now in the “${publishedProject.album}” album.`
                    : `${publishedProject.uploadedCount} photos are now live in your Photography portfolio.`
                  : `“${publishedProject.title}” is now in your ${publishedProject.mediaType === "video" ? "Films" : "Photography"} portfolio.`}
              </p>
              <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row">
                <button
                  type="button"
                  onClick={() => setPublishedProject(null)}
                  className="border border-[var(--border)] px-5 py-3 text-[9px] tracking-[0.13em] uppercase text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)]"
                >
                  Close
                </button>
                <Link
                  to={publishedProject.mediaType === "video" ? "/films" : "/"}
                  onClick={() => setPublishedProject(null)}
                  className="bg-[var(--accent)] px-5 py-3 text-[9px] tracking-[0.13em] uppercase text-[var(--bg)] transition hover:bg-[#d7bb86]"
                >
                  View portfolio
                </Link>
              </div>
            </section>
          </div>
        )}

        <section id="portfolio" className="scroll-mt-24 pt-5">
          <div className="mb-6 flex flex-wrap items-end justify-between gap-4 border-b border-[var(--border)] pb-5">
            <div>
              <p className="text-[10px] tracking-[0.2em] uppercase text-[var(--accent)]">Your work</p>
              <h2 className="font-serif-editorial mt-2 text-4xl font-normal">Portfolio</h2>
            </div>
            <span className="text-xs text-[var(--muted)]">
              {projects.length} {projects.length === 1 ? "project" : "projects"}
            </span>
          </div>

          {loadingProjects ? (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
              {[0, 1, 2].map((item) => (
                <div key={item} className="aspect-[4/3] animate-pulse bg-[var(--surface)]" />
              ))}
            </div>
          ) : projectsError ? (
            <div className="border border-red-400/20 bg-red-400/5 px-5 py-6">
              <p role="alert" className="text-sm text-red-300">{projectsError}</p>
              <button
                type="button"
                onClick={() => loadProjects()}
                className="mt-4 text-[10px] tracking-[0.12em] uppercase text-[var(--accent)] transition hover:text-[var(--text)]"
              >
                Try again
              </button>
            </div>
          ) : projects.length === 0 ? (
            <div className="border border-dashed border-[var(--border)] px-6 py-14 text-center">
              <p className="font-serif-editorial text-3xl">A blank canvas.</p>
              <p className="mt-2 text-sm text-[var(--muted)]">Your published work will appear here.</p>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4 lg:grid-cols-3 xl:grid-cols-4">
              {projects.map((project) => (
                <article
                  key={project._id}
                  className="group overflow-hidden border border-[var(--border)] bg-[var(--surface)] transition-colors hover:border-[var(--accent)]/40"
                >
                  <div className="relative overflow-hidden bg-black">
                    {project.mediaType === "video" ? (
                      <div className="flex aspect-[4/3] w-full items-center justify-center bg-[radial-gradient(ellipse_at_70%_20%,rgba(200,169,110,0.18),transparent_45%),linear-gradient(145deg,#201f1b,#0d0d0c)]">
                        <div className="text-center">
                          <span className="mx-auto flex size-11 items-center justify-center rounded-full border border-[var(--accent)]/50 text-sm text-[var(--accent)]">
                            ▶
                          </span>
                          <span className="mt-3 block text-[9px] tracking-[0.18em] uppercase text-[var(--muted)]">
                            Film
                          </span>
                        </div>
                      </div>
                    ) : (
                      <img
                        src={project.mediaUrl}
                        alt={project.title}
                        loading="lazy"
                        className="aspect-[4/3] w-full object-cover transition duration-700 group-hover:scale-[1.03]"
                      />
                    )}
                    <span className="absolute left-3 top-3 border border-white/15 bg-black/60 px-2.5 py-1 text-[9px] tracking-[0.14em] uppercase text-white/80">
                      {project.mediaType === "video" ? "Film" : "Photo"}
                    </span>
                    {project.mediaType === "video" && (
                      <button
                        type="button"
                        onClick={() => setActiveVideo(project)}
                        aria-label={`Play ${project.title}`}
                        className="absolute inset-0 flex cursor-pointer items-center justify-center bg-black/10 transition hover:bg-black/35"
                      >
                        <span className="flex items-center gap-2 border border-white/50 bg-black/55 px-3 py-2.5 text-[8px] tracking-[0.12em] uppercase text-white transition hover:border-[var(--accent)] hover:text-[var(--accent)] sm:px-4 sm:text-[9px]">
                          <span aria-hidden="true">▶</span>
                          Play film
                        </span>
                      </button>
                    )}
                  </div>
                  <div className="flex items-center justify-between gap-3 p-4">
                    <div className="min-w-0">
                      <h3 className="font-serif-editorial break-words text-base sm:text-xl">{project.title}</h3>
                      <p className="mt-1 text-[9px] tracking-[0.13em] uppercase text-[var(--muted)]">
                        {project.category}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDelete(project)}
                      aria-label={`Delete ${project.title}`}
                      className="shrink-0 border border-[var(--border)] px-3 py-2 text-[9px] tracking-[0.1em] uppercase text-[var(--muted)] transition hover:border-red-400/40 hover:text-red-300"
                    >
                      Delete
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      </div>

      {activeVideo && (
        <div
          onClick={() => setActiveVideo(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/95 p-4 backdrop-blur-sm sm:p-8"
        >
          <button
            type="button"
            onClick={() => setActiveVideo(null)}
            className="absolute right-5 top-5 border border-white/15 px-4 py-2.5 text-[9px] tracking-[0.15em] uppercase text-[var(--muted)] transition hover:border-[var(--accent)] hover:text-[var(--accent)] sm:right-8 sm:top-8"
          >
            Close <span aria-hidden="true" className="ml-2">×</span>
          </button>
          <div
            role="dialog"
            aria-modal="true"
            aria-label={activeVideo.title}
            onClick={(event) => event.stopPropagation()}
            className="mt-8 flex max-h-[90vh] w-full max-w-[96vw] flex-col items-center"
          >
            <video
              src={activeVideo.mediaUrl}
              controls
              autoPlay
              playsInline
              className="max-h-[82vh] w-full object-contain"
            />
            <div className="mt-4 text-center">
              <p className="text-[9px] tracking-[0.15em] uppercase text-[var(--accent)]">
                {activeVideo.category}
              </p>
              <h2 className="font-serif-editorial mt-1 text-3xl">{activeVideo.title}</h2>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
