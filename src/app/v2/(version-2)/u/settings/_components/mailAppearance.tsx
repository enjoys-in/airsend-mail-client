"use client";

import { useState, useEffect, useCallback, memo } from "react";
import { useSettingsPersist } from "@/hooks/use-settings-persist";
import { useFeatureAccess } from "@/hooks/use-feature-access";
import type { IComposingSettings, IDisplay, IPersonalization } from "@/lib/types/get-user-settings-response";
import {
  SettingsPageHeader,
  SettingsSection,
  SettingSelectRow,
  VisualLayoutCard,
  SaveSettingsBar,
} from "./shared";
import { Paintbrush, Layout, Type, Columns, Rows, Maximize2, Minimize2, Check, Hand, Palette } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import {
  COMPOSE_DEFAULT_FONT,
  COMPOSE_DEFAULT_FONT_SIZE,
  COMPOSE_FONT_PRESETS,
  COMPOSE_FONT_SIZES,
  COMPOSE_FONTS,
  fontSizeLabel,
  presetOf,
} from "@/lib/mail/compose-fonts";
import { readSwipeSettings, SWIPE_ACTIONS, SWIPE_ACTION_LABELS, type SwipeAction, type SwipeSettings } from "@/lib/mail/swipe-actions";
import { DEFAULT_APPEARANCE, chosenNow, readAppearance, sameLook, type Appearance } from "@/lib/themes/appearance";
import { previewAppearance } from "@/components/themes/appearance-bridge";
import { useTheme } from "next-themes";
import { ThemeSection } from "./theme-section";

/* ---- defaults ---- */
const DEFAULT_COMPOSING: IComposingSettings = {
  composer_mode: "normal",
  conversations_per_page: 50,
  text_direction: "ltr",
  default_font: COMPOSE_DEFAULT_FONT,
  default_font_size: COMPOSE_DEFAULT_FONT_SIZE,
};

const FONT_OPTIONS = COMPOSE_FONTS.map((f) => ({ value: f, label: f }));

const FONT_SIZE_OPTIONS = COMPOSE_FONT_SIZES.map((px) => ({ value: String(px), label: fontSizeLabel(px) }));

const CONVERSATION_OPTIONS = [
  { value: "25", label: "25 conversations" },
  { value: "50", label: "50 conversations" },
  { value: "100", label: "100 conversations" },
];

const DIRECTION_OPTIONS = [
  { value: "ltr", label: "Left to Right (LTR)" },
  { value: "rtl", label: "Right to Left (RTL)" },
];

const SWIPE_OPTIONS = SWIPE_ACTIONS.map((a) => ({ value: a, label: SWIPE_ACTION_LABELS[a] }));


export default function MailAppearance({ email }: { email: string }) {
  const { settings, saveMultiple, isSaving } = useSettingsPersist(email);
  // The right sidebar (display.showRightSidebar) is an organization member's admin's: their layout choice leaves it as set
  const { isRestrictedSettings: orgManaged } = useFeatureAccess();

  /* local copies for dirty-tracking */
  const [composing, setComposing] = useState<IComposingSettings>(DEFAULT_COMPOSING);
  // The look (personalization.appearance): previewed at once, saved with the bar
  const { resolvedTheme } = useTheme();
  const [look, setLook] = useState<Appearance>(DEFAULT_APPEARANCE);
  // Never chosen: what the screen shows now (the device's light/dark), on AirSend Classic
  const savedLook = (stored: unknown): Appearance =>
    readAppearance(stored) ?? { ...DEFAULT_APPEARANCE, mode: resolvedTheme === "light" ? "light" : "dark" };
  const [inboxLayout, setInboxLayout] = useState<"column" | "row">("column");
  const [composerLayout, setComposerLayout] = useState<"normal" | "maximized">("normal");
  const [density, setDensity] = useState<"comfortable" | "compact">("comfortable");
  const [swipe, setSwipe] = useState<SwipeSettings>(() => readSwipeSettings(undefined));
  const [dirty, setDirty] = useState(false);

  /* sync from store and persistent cache with safe fallbacks */
  useEffect(() => {
    if (!settings) return;
    if (settings.composing) {
      setComposing({
        composer_mode: settings.composing.composer_mode || DEFAULT_COMPOSING.composer_mode,
        conversations_per_page: Number(settings.composing.conversations_per_page) || DEFAULT_COMPOSING.conversations_per_page,
        text_direction: settings.composing.text_direction || DEFAULT_COMPOSING.text_direction,
        default_font: settings.composing.default_font || DEFAULT_COMPOSING.default_font,
        default_font_size: Number(settings.composing.default_font_size) || DEFAULT_COMPOSING.default_font_size,
      });
    }

    const savedLayout = settings.personalization?.layout === "list" ? "row" : "column";
    setInboxLayout(savedLayout);

    const savedDensity = (settings.personalization?.density ||
      (typeof window !== "undefined" ? localStorage.getItem("airsend_density") : null) ||
      "comfortable") as "comfortable" | "compact";
    setDensity(savedDensity);

    const savedComposer = (settings.personalization?.composer_layout ||
      (typeof window !== "undefined" ? localStorage.getItem("airsend_composer_layout") : null) ||
      "normal") as "normal" | "maximized";
    setComposerLayout(savedComposer);
    setSwipe(readSwipeSettings(settings.personalization?.swipe_actions));
    setLook(savedLook(settings.personalization?.appearance));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settings]);

  const changeLook = (next: Appearance) => {
    setLook(next);
    previewAppearance(next);
    markDirty();
  };

  // Leaving the page drops an unsaved preview
  useEffect(() => () => previewAppearance(null), []);

  const markDirty = useCallback(() => setDirty(true), []);

  /* helper for composing fields */
  const updateComposing = <K extends keyof IComposingSettings>(
    key: K,
    value: IComposingSettings[K],
  ) => {
    setComposing((prev) => ({ ...prev, [key]: value }));
    markDirty();
  };

  /* ---- save ---- */
  const handleSave = async () => {
    const displayUpdate = {
      ...settings?.display,
      showRightSidebar: inboxLayout === "column",
    } as IDisplay;
    const personUpdate = {
      ...settings?.personalization,
      layout: inboxLayout === "column" ? "2-column" : "list",
      density,
      composer_layout: composerLayout,
      swipe_actions: swipe,
      // A changed look is stamped now (the last change wins); an unchanged one keeps its time
      appearance: sameLook(look, readAppearance(settings?.personalization?.appearance))
        ? (readAppearance(settings?.personalization?.appearance) ?? look)
        : chosenNow(look),
      // The old field, kept in step for readers of it (org defaults)
      theme: look.mode === "light" ? "light" : "dark",
    } as IPersonalization;

    // Persist immediately to localStorage and notify all live components
    if (typeof window !== "undefined") {
      localStorage.setItem("airsend_density", density);
      localStorage.setItem("airsend_inbox_layout", inboxLayout);
      localStorage.setItem("airsend_composer_layout", composerLayout);
      window.dispatchEvent(new Event("airsend-appearance-updated"));
    }

    await saveMultiple(
      {
        "settings.composing": composing,
        ...(orgManaged ? {} : { "settings.display": displayUpdate }),
        "settings.personalization": personUpdate,
      },
      {
        composing,
        ...(orgManaged ? {} : { display: displayUpdate }),
        personalization: personUpdate,
      },
    );
    // The saved look now shows by itself
    previewAppearance(null);
    setDirty(false);
  };

  const handleReset = () => {
    if (settings?.composing) {
      setComposing({
        composer_mode: settings.composing.composer_mode || DEFAULT_COMPOSING.composer_mode,
        conversations_per_page: Number(settings.composing.conversations_per_page) || DEFAULT_COMPOSING.conversations_per_page,
        text_direction: settings.composing.text_direction || DEFAULT_COMPOSING.text_direction,
        default_font: settings.composing.default_font || DEFAULT_COMPOSING.default_font,
        default_font_size: Number(settings.composing.default_font_size) || DEFAULT_COMPOSING.default_font_size,
      });
    } else {
      setComposing(DEFAULT_COMPOSING);
    }
    const savedLayout = settings?.personalization?.layout === "list" ? "row" : "column";
    setInboxLayout(savedLayout);

    const savedDensity = (settings?.personalization?.density ||
      (typeof window !== "undefined" ? localStorage.getItem("airsend_density") : null) ||
      "comfortable") as "comfortable" | "compact";
    setDensity(savedDensity);

    const savedComposer = (settings?.personalization?.composer_layout ||
      (typeof window !== "undefined" ? localStorage.getItem("airsend_composer_layout") : null) ||
      "normal") as "normal" | "maximized";
    setComposerLayout(savedComposer);
    setSwipe(readSwipeSettings(settings?.personalization?.swipe_actions));
    setLook(savedLook(settings?.personalization?.appearance));
    previewAppearance(null);
    setDirty(false);
  };

  return (
    <div className="w-full space-y-8 animate-in fade-in duration-150">
      <SettingsPageHeader
        title="Appearance"
        description="Customize the theme, layout, message density, typography, and composing environment."
        icon={<Paintbrush className="size-5" />}
        badge={<Badge variant="outline" className="text-xs font-normal">Interface</Badge>}
      />

      {/* ---- Theme Section ---- */}
      <SettingsSection
        title="Theme"
        description="Light or dark, a color theme and an accent color. Saved with your account, so every browser and the desktop app follow."
        icon={<Palette className="size-4" />}
      >
        <ThemeSection value={look} onChange={changeLook} />
      </SettingsSection>

      {/* ---- Composing Section ---- */}
      <SettingsSection
        title="Typography & Composing"
        description="Fonts, writing direction and pagination"
        icon={<Type className="size-4" />}
      >
        <SettingSelectRow
          label="Conversations per page"
          description="How many threads to show per mailbox page"
          value={String(composing.conversations_per_page || DEFAULT_COMPOSING.conversations_per_page)}
          onValueChange={(v) => updateComposing("conversations_per_page", Number(v))}
          placeholder="50 conversations"
          options={CONVERSATION_OPTIONS}
          triggerClassName="sm:w-[170px]"
        />
        <SettingSelectRow
          label="Writing direction"
          description="The direction you write in; the mail you send keeps it"
          value={composing.text_direction || DEFAULT_COMPOSING.text_direction}
          onValueChange={(v) => updateComposing("text_direction", v as "ltr" | "rtl")}
          placeholder="Left to Right (LTR)"
          options={DIRECTION_OPTIONS}
          triggerClassName="sm:w-[170px]"
        />

        {/* Font family & Font size */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3 px-2 rounded-xl hover:bg-muted/40 transition-colors">
          <div className="space-y-0.5">
            <span className="text-sm sm:text-base font-medium text-foreground">
              Default font family & size
            </span>
            <p className="text-xs text-muted-foreground">
              Applied automatically to newly composed emails
            </p>
            {/* One click to the font Gmail or Outlook sends by default */}
            <div className="flex flex-wrap gap-1.5 pt-1.5" role="group" aria-label="Font presets">
              {COMPOSE_FONT_PRESETS.map((p) => {
                const on = presetOf(composing.default_font, Number(composing.default_font_size)) === p;
                return (
                  <button
                    key={p.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() => {
                      setComposing((prev) => ({ ...prev, default_font: p.font, default_font_size: p.size }));
                      markDirty();
                    }}
                    className={cn(
                      "inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs transition-colors",
                      on ? "border-primary bg-primary/10 text-foreground" : "border-border text-muted-foreground hover:bg-muted hover:text-foreground",
                    )}
                  >
                    {on && <Check className="h-3 w-3" />}
                    <span className="font-medium" style={{ fontFamily: p.font }}>{p.label}</span>
                    <span className="opacity-70">· {p.hint}</span>
                  </button>
                );
              })}
            </div>
          </div>
          <div className="flex items-center gap-2 w-full sm:w-auto">
            <div className="flex-1 sm:flex-none">
              <SettingSelectRow
                value={composing.default_font || DEFAULT_COMPOSING.default_font}
                onValueChange={(v) => updateComposing("default_font", v)}
                placeholder="Arial"
                options={FONT_OPTIONS}
                triggerClassName="w-full sm:w-[140px]"
              />
            </div>
            <div className="w-24 sm:w-[95px]">
              <SettingSelectRow
                value={String(composing.default_font_size || DEFAULT_COMPOSING.default_font_size)}
                onValueChange={(v) => updateComposing("default_font_size", Number(v))}
                placeholder="14 px"
                options={FONT_SIZE_OPTIONS}
                triggerClassName="w-full sm:w-[95px]"
              />
            </div>
          </div>
        </div>
      </SettingsSection>

      {/* ---- Layout Section ---- */}
      <SettingsSection
        title="Layout & Panes"
        description="Configure your inbox view split and default composer sizing"
        icon={<Layout className="size-4" />}
      >
        <div className="space-y-6 pt-2">
          {/* Inbox layout */}
          <div className="space-y-3">
            <span className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Inbox Layout
            </span>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 max-w-lg">
              <VisualLayoutCard
                title="Column Split"
                description="List and reading pane side-by-side"
                icon={<Columns className="size-5" />}
                selected={inboxLayout === "column"}
                onSelect={() => { setInboxLayout("column"); markDirty(); }}
                preview={
                  <div className="w-full h-16 rounded-md bg-muted/60 p-1.5 flex gap-1.5 border border-border/50">
                    <div className="w-1/3 h-full rounded bg-muted-foreground/20 space-y-1 p-1">
                      <div className="w-full h-1.5 bg-muted-foreground/30 rounded" />
                      <div className="w-3/4 h-1.5 bg-muted-foreground/20 rounded" />
                    </div>
                    <div className="flex-1 h-full rounded bg-muted-foreground/10 p-1 space-y-1">
                      <div className="w-1/2 h-2 bg-muted-foreground/30 rounded" />
                      <div className="w-full h-1.5 bg-muted-foreground/20 rounded" />
                      <div className="w-4/5 h-1.5 bg-muted-foreground/20 rounded" />
                    </div>
                  </div>
                }
              />
              <VisualLayoutCard
                title="Row View"
                description="Full-width thread list"
                icon={<Rows className="size-5" />}
                selected={inboxLayout === "row"}
                onSelect={() => { setInboxLayout("row"); markDirty(); }}
                preview={
                  <div className="w-full h-16 rounded-md bg-muted/60 p-1.5 flex flex-col gap-1 border border-border/50 justify-center">
                    <div className="w-full h-2 rounded bg-muted-foreground/25" />
                    <div className="w-full h-2 rounded bg-muted-foreground/20" />
                    <div className="w-full h-2 rounded bg-muted-foreground/15" />
                  </div>
                }
              />
            </div>
          </div>

          {/* Composer layout */}
          <div className="space-y-3 pt-4 border-t border-border/40">
            <span className="text-xs sm:text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Composer Sizing
            </span>
            <div className="grid grid-cols-2 gap-3 sm:gap-4 max-w-lg">
              <VisualLayoutCard
                title="Normal Window"
                description="Floating bottom-right drawer"
                icon={<Minimize2 className="size-5" />}
                selected={composerLayout === "normal"}
                onSelect={() => { setComposerLayout("normal"); markDirty(); }}
                preview={
                  <div className="w-full h-16 rounded-md bg-muted/60 p-1.5 relative border border-border/50">
                    <div className="absolute bottom-1.5 right-1.5 w-1/2 h-4/5 rounded bg-primary/20 border border-primary/40 flex flex-col p-1 gap-0.5">
                      <div className="w-full h-1 bg-primary/40 rounded" />
                      <div className="w-3/4 h-1 bg-primary/30 rounded" />
                    </div>
                  </div>
                }
              />
              <VisualLayoutCard
                title="Maximized Modal"
                description="Centered modal with focus"
                icon={<Maximize2 className="size-5" />}
                selected={composerLayout === "maximized"}
                onSelect={() => { setComposerLayout("maximized"); markDirty(); }}
                preview={
                  <div className="w-full h-16 rounded-md bg-muted/60 p-1.5 flex items-center justify-center border border-border/50">
                    <div className="w-4/5 h-4/5 rounded bg-primary/20 border border-primary/40 p-1 space-y-1">
                      <div className="w-1/2 h-1 bg-primary/40 rounded" />
                      <div className="w-full h-1 bg-primary/30 rounded" />
                      <div className="w-3/4 h-1 bg-primary/20 rounded" />
                    </div>
                  </div>
                }
              />
            </div>
          </div>
        </div>
      </SettingsSection>

      {/* ---- Density Section ---- */}
      <SettingsSection
        title="Display Density"
        description="Choose the compact spacing between list items and table rows"
        icon={<Paintbrush className="size-4" />}
      >
        <div className="grid grid-cols-2 gap-3 sm:gap-4 max-w-lg pt-1">
          <VisualLayoutCard
            title="Comfortable"
            description="Generous padding for clarity"
            selected={density === "comfortable"}
            onSelect={() => { setDensity("comfortable"); markDirty(); }}
            preview={
              <div className="w-full h-16 rounded-md bg-muted/60 p-2 flex flex-col justify-around border border-border/50">
                <div className="flex items-center gap-2">
                  <div className="size-2 rounded-full bg-primary/60 shrink-0" />
                  <div className="h-2 w-full bg-muted-foreground/30 rounded" />
                </div>
                <div className="flex items-center gap-2">
                  <div className="size-2 rounded-full bg-muted-foreground/40 shrink-0" />
                  <div className="h-2 w-3/4 bg-muted-foreground/20 rounded" />
                </div>
              </div>
            }
          />
          <VisualLayoutCard
            title="Compact"
            description="Dense layout for large inboxes"
            selected={density === "compact"}
            onSelect={() => { setDensity("compact"); markDirty(); }}
            preview={
              <div className="w-full h-16 rounded-md bg-muted/60 p-1 flex flex-col justify-between border border-border/50">
                <div className="h-1.5 w-full bg-muted-foreground/30 rounded" />
                <div className="h-1.5 w-5/6 bg-muted-foreground/25 rounded" />
                <div className="h-1.5 w-4/5 bg-muted-foreground/20 rounded" />
                <div className="h-1.5 w-full bg-muted-foreground/15 rounded" />
              </div>
            }
          />
        </div>
      </SettingsSection>

      {/* ---- Swipe Section ---- */}
      <SettingsSection
        title="Swipe actions"
        description="Swipe a mail left or right on a touch screen to act on it without opening it"
        icon={<Hand className="size-4" />}
      >
        <SettingSelectRow
          label="Swipe right"
          description="What sliding a mail to the right does"
          value={swipe.right}
          onValueChange={(v) => { setSwipe((s) => ({ ...s, right: v as SwipeAction })); markDirty(); }}
          placeholder="Archive"
          options={SWIPE_OPTIONS}
          triggerClassName="sm:w-[220px]"
        />
        <SettingSelectRow
          label="Swipe left"
          description="What sliding a mail to the left does"
          value={swipe.left}
          onValueChange={(v) => { setSwipe((s) => ({ ...s, left: v as SwipeAction })); markDirty(); }}
          placeholder="Delete"
          options={SWIPE_OPTIONS}
          triggerClassName="sm:w-[220px]"
        />
      </SettingsSection>

      <SaveSettingsBar onSave={handleSave} onReset={handleReset} show={dirty} isSaving={isSaving} />
    </div>
  );
}
