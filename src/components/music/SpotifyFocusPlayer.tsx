"use client";

import { useState, useEffect } from "react";
import {
  SPOTIFY_FOCUS_PRESETS,
  DEFAULT_SPOTIFY_PRESET,
  parseSpotifyUrl,
  createCustomSpotifyPlaylist,
  type SpotifyPreset,
  type CustomSpotifyPlaylist,
} from "@/core/spotify";
import {
  HeadphonesIcon,
  XIcon,
  MusicIcon,
  PlusIcon,
  TrashIcon,
} from "@/components/ui/icons";

const STORAGE_KEY_URL = "kalding_spotify_embed_url";
const STORAGE_KEY_PRESET_ID = "kalding_spotify_preset_id";
const STORAGE_KEY_CUSTOM_LINK = "kalding_spotify_custom_link";
const STORAGE_KEY_CUSTOM_PLAYLISTS = "kalding_custom_spotify_playlists";

const EMOJI_PRESETS = ["🎧", "⚡", "☕", "🧠", "🎹", "🌿", "🌙", "🚀", "📚", "🔥"];

function getDefaultEmbedUrl(): string {
  return (
    DEFAULT_SPOTIFY_PRESET.url.replace(
      "open.spotify.com/",
      "open.spotify.com/embed/",
    ) + "?utm_source=generator&theme=0"
  );
}

export function SpotifyFocusPlayer() {
  const [isOpen, setIsOpen] = useState(false);
  const [hasInteracted, setHasInteracted] = useState(false);
  const [hasLoadedPlayer, setHasLoadedPlayer] = useState(false);

  const [activePresetId, setActivePresetId] = useState<string>(() => {
    if (typeof window === "undefined") return DEFAULT_SPOTIFY_PRESET.id;
    try {
      return (
        localStorage.getItem(STORAGE_KEY_PRESET_ID) ||
        DEFAULT_SPOTIFY_PRESET.id
      );
    } catch {
      return DEFAULT_SPOTIFY_PRESET.id;
    }
  });

  const [embedUrl, setEmbedUrl] = useState<string>(() => {
    if (typeof window === "undefined") return getDefaultEmbedUrl();
    try {
      return localStorage.getItem(STORAGE_KEY_URL) || getDefaultEmbedUrl();
    } catch {
      return getDefaultEmbedUrl();
    }
  });

  // User's custom named playlists
  const [customPlaylists, setCustomPlaylists] = useState<CustomSpotifyPlaylist[]>(() => {
    if (typeof window === "undefined") return [];
    try {
      const raw = localStorage.getItem(STORAGE_KEY_CUSTOM_PLAYLISTS);
      return raw ? JSON.parse(raw) : [];
    } catch {
      return [];
    }
  });

  const persistCustomPlaylists = (updated: CustomSpotifyPlaylist[]) => {
    setCustomPlaylists(updated);
    try {
      localStorage.setItem(STORAGE_KEY_CUSTOM_PLAYLISTS, JSON.stringify(updated));
    } catch {
      // Ignore
    }
  };

  // Add Playlist Form State
  const [showAddForm, setShowAddForm] = useState(false);
  const [newName, setNewName] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newEmoji, setNewEmoji] = useState("🎧");
  const [addError, setAddError] = useState<string | null>(null);

  // Quick single URL input state
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customLinkInput, setCustomLinkInput] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    try {
      return localStorage.getItem(STORAGE_KEY_CUSTOM_LINK) || "";
    } catch {
      return "";
    }
  });
  const [customError, setCustomError] = useState<string | null>(null);

  // Keyboard shortcut: Alt + M toggles the player
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.altKey && (e.key === "m" || e.key === "M")) {
        e.preventDefault();
        setIsOpen((prev) => {
          const next = !prev;
          if (next) {
            setHasInteracted(true);
            setHasLoadedPlayer(true);
          }
          return next;
        });
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  const handleOpen = () => {
    setIsOpen(true);
    setHasInteracted(true);
    setHasLoadedPlayer(true);
  };

  const handleUnloadPlayer = () => {
    setHasLoadedPlayer(false);
    setHasInteracted(false);
    setIsOpen(false);
  };

  const handleSelectPreset = (preset: SpotifyPreset) => {
    const parsed = parseSpotifyUrl(preset.url);
    if (!parsed) return;

    setActivePresetId(preset.id);
    setEmbedUrl(parsed.embedUrl);
    setShowCustomInput(false);
    setShowAddForm(false);
    setCustomError(null);
    setHasInteracted(true);

    try {
      localStorage.setItem(STORAGE_KEY_URL, parsed.embedUrl);
      localStorage.setItem(STORAGE_KEY_PRESET_ID, preset.id);
    } catch {
      // Ignore
    }
  };

  const handleSelectCustomPlaylist = (playlist: CustomSpotifyPlaylist) => {
    setActivePresetId(playlist.id);
    setEmbedUrl(playlist.embedUrl);
    setShowCustomInput(false);
    setShowAddForm(false);
    setCustomError(null);
    setHasInteracted(true);

    try {
      localStorage.setItem(STORAGE_KEY_URL, playlist.embedUrl);
      localStorage.setItem(STORAGE_KEY_PRESET_ID, playlist.id);
    } catch {
      // Ignore
    }
  };

  const handleAddCustomPlaylist = (e: React.FormEvent) => {
    e.preventDefault();
    setAddError(null);

    const result = createCustomSpotifyPlaylist(newName, newUrl, newEmoji);
    if (!result.success) {
      setAddError(result.error);
      return;
    }

    const created = result.playlist;
    const updated = [created, ...customPlaylists];
    persistCustomPlaylists(updated);

    // Immediately play the new custom playlist
    setActivePresetId(created.id);
    setEmbedUrl(created.embedUrl);
    setHasInteracted(true);
    setShowAddForm(false);
    setNewName("");
    setNewUrl("");
    setNewEmoji("🎧");

    try {
      localStorage.setItem(STORAGE_KEY_URL, created.embedUrl);
      localStorage.setItem(STORAGE_KEY_PRESET_ID, created.id);
    } catch {
      // Ignore
    }
  };

  const handleDeleteCustomPlaylist = (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const updated = customPlaylists.filter((p) => p.id !== id);
    persistCustomPlaylists(updated);

    if (activePresetId === id) {
      handleSelectPreset(DEFAULT_SPOTIFY_PRESET);
    }
  };

  const handleApplyCustomLink = (e: React.FormEvent) => {
    e.preventDefault();
    setCustomError(null);

    const parsed = parseSpotifyUrl(customLinkInput);
    if (!parsed) {
      setCustomError("Paste a valid Spotify playlist, album, or track link.");
      return;
    }

    setActivePresetId("custom");
    setEmbedUrl(parsed.embedUrl);
    setHasInteracted(true);

    try {
      localStorage.setItem(STORAGE_KEY_URL, parsed.embedUrl);
      localStorage.setItem(STORAGE_KEY_PRESET_ID, "custom");
      localStorage.setItem(STORAGE_KEY_CUSTOM_LINK, customLinkInput.trim());
    } catch {
      // Ignore
    }
  };

  const activePreset = SPOTIFY_FOCUS_PRESETS.find(
    (p) => p.id === activePresetId,
  );
  const activeCustom = customPlaylists.find((p) => p.id === activePresetId);
  const currentDisplayName = activePreset
    ? `${activePreset.emoji} ${activePreset.name}`
    : activeCustom
      ? `${activeCustom.emoji} ${activeCustom.name}`
      : "Custom Track";

  return (
    <aside
      aria-label="Spotify Focus Beats"
      className="fixed bottom-4 right-4 z-40 select-none print:hidden"
    >
      {/* 1. COLLAPSED FLOATING PILL */}
      <div className={isOpen ? "hidden" : "block"}>
        <button
          type="button"
          onClick={handleOpen}
          className="border-border bg-card/95 hover:border-primary/80 hover:bg-card text-foreground group flex items-center gap-2 rounded-full border-2 px-3.5 py-2 shadow-lg backdrop-blur-md transition-all hover:scale-105 hover:shadow-xl active:scale-95"
          title="Open Spotify Focus Beats (Alt+M)"
        >
          <span className="bg-primary/10 text-primary flex size-6 items-center justify-center rounded-full transition-transform group-hover:scale-110">
            <HeadphonesIcon size={14} />
          </span>
          <span className="text-xs font-black tracking-wide">Focus Beats</span>
          <span className="border-border/60 bg-background/80 text-muted rounded-full border px-2 py-0.5 text-[10px] font-bold max-w-[120px] truncate">
            {currentDisplayName}
          </span>

          {/* Equalizer pulse indicator when music has been started */}
          {hasInteracted && (
            <span
              className="flex items-center gap-0.5 ml-0.5 text-primary"
              title="Music playing in background"
            >
              <span className="h-2 w-0.5 rounded-full bg-primary animate-pulse" />
              <span className="h-3.5 w-0.5 rounded-full bg-primary animate-pulse delay-75" />
              <span className="h-2.5 w-0.5 rounded-full bg-primary animate-pulse delay-150" />
            </span>
          )}
        </button>
      </div>

      {/* 2. EXPANDED MINI-PLAYER CARD
          Note: We keep the card mounted in the DOM when collapsed so the Spotify iframe
          does NOT reload or pause music! */}
      <div
        className={`transition-all duration-200 origin-bottom-right ${
          isOpen
            ? "opacity-100 scale-100 pointer-events-auto"
            : "opacity-0 scale-95 pointer-events-none absolute bottom-0 right-0 max-h-0 max-w-0 overflow-hidden"
        }`}
      >
        <div className="border-border bg-card/95 text-foreground flex w-80 flex-col gap-3 rounded-3xl border-2 p-3.5 shadow-2xl backdrop-blur-md sm:w-[420px] animate-pop">
          {/* Card Header */}
          <div className="flex items-center justify-between border-b border-border/80 pb-2.5">
            <div className="flex items-center gap-2">
              <div className="bg-primary/15 text-primary flex size-7 items-center justify-center rounded-xl">
                <MusicIcon size={16} />
              </div>
              <div className="flex flex-col">
                <div className="flex items-center gap-1.5">
                  <h3 className="text-foreground text-sm font-black">Focus Beats</h3>
                  <span className="bg-[#1DB954]/15 text-[#1DB954] rounded-full px-1.5 py-0.2 text-[9px] font-black uppercase tracking-wider">
                    Spotify
                  </span>
                </div>
                <span className="text-muted text-[10px] font-bold">
                  {activePreset
                    ? activePreset.description
                    : activeCustom
                      ? `Custom: ${activeCustom.name}`
                      : "Custom Study Stream"}
                </span>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              {hasLoadedPlayer && (
                <button
                  type="button"
                  onClick={handleUnloadPlayer}
                  className="text-muted hover:bg-danger/10 hover:text-danger-fg rounded-xl px-2 py-1 text-[10px] font-black transition-colors"
                  title="Stop music and unload Spotify iframe to free memory"
                >
                  Unload
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="text-muted hover:bg-border/60 hover:text-foreground flex size-7 items-center justify-center rounded-xl transition-colors"
                title="Minimize player — music keeps playing! (Alt+M)"
              >
                <XIcon size={16} />
              </button>
            </div>
          </div>

          {/* Preset Pills & Custom Playlists Bar */}
          <div className="flex flex-wrap items-center gap-1.5 max-h-28 overflow-y-auto pr-0.5">
            {/* Curated Presets */}
            {SPOTIFY_FOCUS_PRESETS.map((preset) => {
              const isSelected = activePresetId === preset.id;
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => handleSelectPreset(preset)}
                  className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition-all ${
                    isSelected
                      ? "border-primary bg-primary/15 text-primary shadow-xs"
                      : "border-border/80 bg-background/60 text-muted hover:border-primary/50 hover:text-foreground"
                  }`}
                >
                  <span>{preset.emoji}</span>
                  <span>{preset.name}</span>
                </button>
              );
            })}

            {/* User Custom Playlists */}
            {customPlaylists.map((cp) => {
              const isSelected = activePresetId === cp.id;
              return (
                <div
                  key={cp.id}
                  onClick={() => handleSelectCustomPlaylist(cp)}
                  className={`group flex items-center gap-1 rounded-full border pl-2.5 pr-1.5 py-1 text-xs font-bold transition-all cursor-pointer ${
                    isSelected
                      ? "border-primary bg-primary/15 text-primary shadow-xs"
                      : "border-border/80 bg-background/60 text-muted hover:border-primary/50 hover:text-foreground"
                  }`}
                >
                  <span>{cp.emoji}</span>
                  <span className="max-w-[100px] truncate">{cp.name}</span>
                  <button
                    type="button"
                    onClick={(e) => handleDeleteCustomPlaylist(cp.id, e)}
                    className="text-muted hover:text-danger-fg ml-0.5 flex size-4 items-center justify-center rounded-full hover:bg-danger/20 transition-colors"
                    title={`Delete "${cp.name}"`}
                  >
                    <TrashIcon size={11} />
                  </button>
                </div>
              );
            })}

            {/* Add Playlist Button */}
            <button
              type="button"
              onClick={() => {
                setShowAddForm((prev) => !prev);
                setShowCustomInput(false);
              }}
              className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-xs font-bold transition-all ${
                showAddForm
                  ? "border-primary bg-primary/15 text-primary"
                  : "border-primary/60 bg-primary/5 text-primary hover:bg-primary/15"
              }`}
              title="Add a custom Spotify playlist"
            >
              <PlusIcon size={12} />
              <span>Add Playlist</span>
            </button>

            {/* Quick URL Toggle */}
            <button
              type="button"
              onClick={() => {
                setShowCustomInput((prev) => !prev);
                setShowAddForm(false);
              }}
              className={`flex items-center gap-1 rounded-full border px-2 py-1 text-xs font-bold transition-all ${
                showCustomInput || activePresetId === "custom"
                  ? "border-border bg-border/40 text-foreground"
                  : "border-border/80 bg-background/60 text-muted hover:text-foreground"
              }`}
              title="Paste one-off Spotify URL"
            >
              <span>🔗 Link</span>
            </button>
          </div>

          {/* ADD PLAYLIST FORM */}
          {showAddForm && (
            <form
              onSubmit={handleAddCustomPlaylist}
              className="border-primary/40 bg-background/90 flex flex-col gap-2 rounded-2xl border p-2.5 shadow-sm"
            >
              <div className="flex items-center justify-between">
                <span className="text-foreground text-xs font-black">
                  Add Custom Spotify Playlist
                </span>
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="text-muted hover:text-foreground text-xs"
                >
                  Cancel
                </button>
              </div>

              {/* Name & Emoji inputs */}
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Playlist Name (e.g. Chill Synthwave, Coding Mix)..."
                  className="border-border bg-card text-foreground placeholder:text-muted/60 focus:border-primary focus:ring-primary/20 flex-1 rounded-xl border px-2.5 py-1.5 text-xs font-bold focus:outline-none focus:ring-2"
                  maxLength={40}
                  required
                />
                <input
                  type="text"
                  value={newEmoji}
                  onChange={(e) => setNewEmoji(e.target.value)}
                  title="Emoji icon"
                  className="border-border bg-card text-foreground text-center focus:border-primary w-10 rounded-xl border py-1.5 text-xs font-bold focus:outline-none"
                  maxLength={3}
                />
              </div>

              {/* Quick Emoji selection */}
              <div className="flex items-center gap-1 overflow-x-auto py-0.5">
                <span className="text-muted text-[10px] font-bold mr-1">Icon:</span>
                {EMOJI_PRESETS.map((em) => (
                  <button
                    key={em}
                    type="button"
                    onClick={() => setNewEmoji(em)}
                    className={`rounded-lg px-1.5 py-0.5 text-xs transition-transform hover:scale-125 ${
                      newEmoji === em ? "bg-primary/20 border border-primary/50" : ""
                    }`}
                  >
                    {em}
                  </button>
                ))}
              </div>

              {/* URL input & submit */}
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={newUrl}
                  onChange={(e) => setNewUrl(e.target.value)}
                  placeholder="Spotify URL (playlist, album, or track)..."
                  className="border-border bg-card text-foreground placeholder:text-muted/60 focus:border-primary focus:ring-primary/20 flex-1 rounded-xl border px-2.5 py-1.5 text-xs font-mono focus:outline-none focus:ring-2"
                  required
                />
                <button
                  type="submit"
                  className="bg-primary text-on-primary hover:bg-primary/90 rounded-xl px-3 py-1.5 text-xs font-black transition-colors whitespace-nowrap"
                >
                  Save & Play
                </button>
              </div>

              {addError && (
                <span className="text-danger-fg text-[10px] font-bold">
                  {addError}
                </span>
              )}
            </form>
          )}

          {/* Quick One-off Link Input Form */}
          {showCustomInput && !showAddForm && (
            <form onSubmit={handleApplyCustomLink} className="flex flex-col gap-1.5 pt-1">
              <div className="flex items-center gap-1.5">
                <input
                  type="text"
                  value={customLinkInput}
                  onChange={(e) => {
                    setCustomLinkInput(e.target.value);
                    if (customError) setCustomError(null);
                  }}
                  placeholder="Paste Spotify playlist or album URL..."
                  className="border-border bg-background text-foreground placeholder:text-muted/60 focus:border-primary focus:ring-primary/20 flex-1 rounded-xl border px-2.5 py-1.5 text-xs font-mono focus:outline-none focus:ring-2"
                />
                <button
                  type="submit"
                  className="bg-primary text-on-primary hover:bg-primary/90 rounded-xl px-3 py-1.5 text-xs font-black transition-colors"
                >
                  Load
                </button>
              </div>
              {customError && (
                <span className="text-danger-fg text-[10px] font-bold">
                  {customError}
                </span>
              )}
            </form>
          )}

          {/* Spotify Official Embed iframe (Lazy-mounted on open; unmounted on Unload to free RAM) */}
          {hasLoadedPlayer && (
            <div className="overflow-hidden rounded-2xl border border-border/80 shadow-inner bg-background/60">
              <iframe
                src={embedUrl}
                width="100%"
                height="152"
                allow="autoplay; clipboard-write; encrypted-media; fullscreen; picture-in-picture"
                loading="lazy"
                title="Spotify Embed Focus Player"
                className="w-full border-0"
              />
            </div>
          )}

          {/* Helper Tips Footer */}
          <div className="flex items-center justify-between text-[10px] font-bold text-muted px-1">
            <span>Minimizing keeps music playing in background</span>
            <span className="border-border/60 bg-background/80 rounded px-1.5 py-0.5 font-mono">
              Alt+M
            </span>
          </div>
        </div>
      </div>
    </aside>
  );
}
