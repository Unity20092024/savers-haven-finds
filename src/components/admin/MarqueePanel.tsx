import { useState, type FormEvent } from "react";
import { ArrowDown, ArrowUp, Plus, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { useServerFn } from "@tanstack/react-start";
import { useQueryClient } from "@tanstack/react-query";
import { Button } from "@/components/ui/button";
import { AnnouncementMarquee } from "@/components/storefront/AnnouncementMarquee";
import {
  announcementKinds,
  marqueeColors,
  marqueeSchema,
  type MarqueeSettings,
} from "@/lib/marquee";
import { saveMarqueeFn } from "@/lib/deals.functions";

type Announcement = MarqueeSettings["announcements"][number];

const field = "block w-full bg-paper p-2 brutal-border";

function localTime(value: string | null) {
  if (!value) return "";
  const time = new Date(value);
  return new Date(time.getTime() - time.getTimezoneOffset() * 60_000).toISOString().slice(0, 16);
}

export function MarqueePanel({ initial }: { initial: MarqueeSettings }) {
  const [settings, setSettings] = useState(initial);
  const [saving, setSaving] = useState(false);
  const save = useServerFn(saveMarqueeFn);
  const client = useQueryClient();

  function update(id: string, patch: Partial<Announcement>) {
    setSettings((previous) => ({
      ...previous,
      announcements: previous.announcements.map((item) =>
        item.id === id ? { ...item, ...patch } : item,
      ),
    }));
  }

  function move(index: number, delta: number) {
    setSettings((previous) => {
      const announcements = [...previous.announcements];
      const target = index + delta;
      if (target < 0 || target >= announcements.length) return previous;
      const item = announcements[index];
      const neighbor = announcements[target];
      if (!item || !neighbor) return previous;
      announcements[index] = neighbor;
      announcements[target] = item;
      return { ...previous, announcements };
    });
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    const parsed = marqueeSchema.safeParse(settings);
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check the settings and try again.");
      return;
    }
    setSaving(true);
    try {
      const saved = await save({ data: parsed.data });
      setSettings(saved);
      await Promise.all([
        client.invalidateQueries({ queryKey: ["admin-dashboard"] }),
        client.invalidateQueries({ queryKey: ["public-site-settings"] }),
      ]);
      toast.success("Announcements saved.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not save announcements.");
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={submit} className="min-w-0 space-y-5 bg-paper p-4 brutal-border sm:p-6">
      <h2 className="font-display text-2xl uppercase">Announcement marquee</h2>
      <div className="min-w-0 overflow-hidden brutal-border">
        <AnnouncementMarquee settings={settings} initialTime={Date.now()} />
        {!settings.enabled && <p className="p-3">The marquee is disabled.</p>}
      </div>
      <fieldset disabled={saving} className="space-y-5">
        <label className="flex items-center gap-2">
          <input
            type="checkbox"
            checked={settings.enabled}
            onChange={(e) => setSettings({ ...settings, enabled: e.target.checked })}
          />
          Show announcement marquee
        </label>
        <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {(["background", "foreground"] as const).map((key) => (
            <label key={key}>
              {key === "background" ? "Background" : "Text color"}
              <select
                className={field}
                value={settings[key]}
                onChange={(e) =>
                  setSettings({ ...settings, [key]: e.target.value as MarqueeSettings[typeof key] })
                }
              >
                {marqueeColors.map((color) => (
                  <option key={color} value={color}>
                    {color}
                  </option>
                ))}
              </select>
            </label>
          ))}
          <label>
            Direction
            <select
              className={field}
              value={settings.direction}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  direction: e.target.value as MarqueeSettings["direction"],
                })
              }
            >
              <option value="left">Left</option>
              <option value="right">Right</option>
            </select>
          </label>
          <label>
            Speed (px/sec)
            <input
              className={field}
              type="number"
              required
              min="20"
              max="150"
              value={settings.speed || ""}
              onChange={(e) => setSettings({ ...settings, speed: Number(e.target.value) })}
            />
          </label>
        </div>
        <p className="text-sm">Start and expiration use your device’s time zone.</p>
        {settings.announcements.map((item, index) => (
          <fieldset key={item.id} className="min-w-0 space-y-3 bg-background p-3 brutal-border">
            <legend className="bg-brand-cyan px-2 font-bold">Announcement {index + 1}</legend>
            <div className="grid gap-3 sm:grid-cols-2">
              <label>
                Text
                <input
                  className={field}
                  required
                  maxLength={160}
                  value={item.text}
                  onChange={(e) => update(item.id, { text: e.target.value })}
                />
              </label>
              <label>
                Destination (optional)
                <input
                  className={field}
                  maxLength={1000}
                  value={item.href}
                  onChange={(e) => update(item.id, { href: e.target.value })}
                />
              </label>
              <label>
                Type
                <select
                  className={field}
                  value={item.kind}
                  onChange={(e) =>
                    update(item.id, { kind: e.target.value as Announcement["kind"] })
                  }
                >
                  {announcementKinds.map((kind) => (
                    <option key={kind}>{kind}</option>
                  ))}
                </select>
              </label>
              {(["startsAt", "endsAt"] as const).map((key) => (
                <label key={key}>
                  {key === "startsAt" ? "Start" : "Expiration"}
                  <input
                    className={field}
                    type="datetime-local"
                    value={localTime(item[key])}
                    onChange={(e) =>
                      update(item.id, {
                        [key]: e.target.value ? new Date(e.target.value).toISOString() : null,
                      })
                    }
                  />
                </label>
              ))}
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <label className="mr-auto flex items-center gap-2">
                <input
                  type="checkbox"
                  checked={item.enabled}
                  onChange={(e) => update(item.id, { enabled: e.target.checked })}
                />{" "}
                Enabled
              </label>
              <Button
                type="button"
                variant="outline"
                aria-label={`Move announcement ${index + 1} up`}
                disabled={index === 0}
                onClick={() => move(index, -1)}
              >
                <ArrowUp />
              </Button>
              <Button
                type="button"
                variant="outline"
                aria-label={`Move announcement ${index + 1} down`}
                disabled={index === settings.announcements.length - 1}
                onClick={() => move(index, 1)}
              >
                <ArrowDown />
              </Button>
              <Button
                type="button"
                variant="outline"
                aria-label={`Delete announcement ${index + 1}`}
                onClick={() =>
                  setSettings({
                    ...settings,
                    announcements: settings.announcements.filter((entry) => entry.id !== item.id),
                  })
                }
              >
                <Trash2 />
              </Button>
            </div>
          </fieldset>
        ))}
        <div className="flex flex-wrap gap-3">
          <Button
            type="button"
            variant="brutalCyan"
            disabled={settings.announcements.length >= 30}
            onClick={() =>
              setSettings({
                ...settings,
                announcements: [
                  ...settings.announcements,
                  {
                    id: crypto.randomUUID(),
                    text: "",
                    href: "",
                    enabled: true,
                    kind: "Promotion",
                    startsAt: null,
                    endsAt: null,
                  },
                ],
              })
            }
          >
            <Plus /> Add announcement
          </Button>
          <Button type="submit" variant="brutalBlack">
            {saving ? "Saving…" : "Save marquee"}
          </Button>
        </div>
      </fieldset>
    </form>
  );
}
