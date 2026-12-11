import { useState, type FormEvent } from "react";
import { Pencil, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  CARD_STYLES,
  categoryInputSchema,
  slugifyCategory,
  type CardStyle,
  type CategoryInput,
  type CategoryItem,
} from "@/lib/deals-logic";

interface CategoryPanelProps {
  categories: CategoryItem[];
  isSaving: boolean;
  sortStart?: number;
  onSave: (input: CategoryInput) => Promise<void>;
  onDelete: (id: string) => Promise<void>;
}

const STYLE_LABELS: Record<CardStyle, string> = {
  "acid-block": "Acid Block (Yellow + Crisp Paper)",
  "zine-cutout": "Zine Cutout (Hot Pink + Ink Black)",
  "cyber-grid": "Cyber Grid (Electric Cyan + Lime)",
  "signal-poster": "Signal Poster (Signal Orange + Lime)",
};

export function CategoryPanel({
  categories,
  isSaving,
  onSave,
  onDelete,
  sortStart = categories.length + 1,
}: CategoryPanelProps) {
  const [editingId, setEditingId] = useState<string | null>(null);
  const [name, setName] = useState("");
  const [tagline, setTagline] = useState("");
  const [cardStyle, setCardStyle] = useState<CardStyle>("cyber-grid");
  const [sortOrder, setSortOrder] = useState(String(sortStart));
  const [error, setError] = useState<string | null>(null);

  function startEdit(cat: CategoryItem) {
    setEditingId(cat.id);
    setName(cat.name);
    setTagline(cat.tagline);
    setCardStyle(cat.card_style);
    setSortOrder(String(cat.sort_order));
    setError(null);
  }

  function resetForm() {
    setEditingId(null);
    setName("");
    setTagline("");
    setCardStyle("cyber-grid");
    setSortOrder(String(sortStart));
    setError(null);
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    setError(null);
    const slug = slugifyCategory(name);
    const parsedOrder = Number.parseInt(sortOrder, 10);
    const parsed = categoryInputSchema.safeParse({
      ...(editingId ? { id: editingId } : {}),
      name,
      slug,
      tagline,
      card_style: cardStyle,
      sort_order: Number.isFinite(parsedOrder) ? parsedOrder : 0,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Check category details.");
      return;
    }
    await onSave(parsed.data);
    resetForm();
  }

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
      <form
        onSubmit={handleSubmit}
        className="space-y-4 bg-paper p-5 brutal-border brutal-shadow lg:col-span-5"
      >
        <h2 className="font-display text-lg uppercase">
          {editingId ? "Edit Category" : "Create New Category"}
        </h2>

        {error ? (
          <div className="bg-brand-pink p-2.5 font-mono text-xs font-bold text-paper brutal-border">
            {error}
          </div>
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor="cat-name" className="font-mono text-xs font-bold uppercase">
            Category Name *
          </Label>
          <Input
            id="cat-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. EVERYDAY GEAR"
            className="brutal-border bg-paper uppercase"
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cat-tagline" className="font-mono text-xs font-bold uppercase">
            Banner Tagline
          </Label>
          <Input
            id="cat-tagline"
            value={tagline}
            onChange={(e) => setTagline(e.target.value)}
            placeholder="Short loud subheading for this section"
            className="brutal-border bg-paper"
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cat-style" className="font-mono text-xs font-bold uppercase">
            Neo-Brutalist Card Style
          </Label>
          <select
            id="cat-style"
            value={cardStyle}
            onChange={(e) => setCardStyle(e.target.value as CardStyle)}
            className="flex h-10 w-full bg-paper px-3 text-sm font-bold text-ink brutal-border"
          >
            {CARD_STYLES.map((style) => (
              <option key={style} value={style}>
                {STYLE_LABELS[style]}
              </option>
            ))}
          </select>
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="cat-order" className="font-mono text-xs font-bold uppercase">
            Section Order
          </Label>
          <Input
            id="cat-order"
            type="number"
            min={0}
            value={sortOrder}
            onChange={(e) => setSortOrder(e.target.value)}
            className="brutal-border bg-paper font-mono"
          />
        </div>

        <div className="flex gap-2 pt-2">
          <Button type="submit" variant="brutalLime" disabled={isSaving}>
            <Plus className="h-4 w-4" />
            {editingId ? "Update Category" : "Add Category"}
          </Button>
          {editingId ? (
            <Button type="button" variant="outline" onClick={resetForm}>
              Cancel
            </Button>
          ) : null}
        </div>
      </form>

      <div className="space-y-3 lg:col-span-7">
        {categories.map((cat) => (
          <div
            key={cat.id}
            className="flex flex-wrap items-center justify-between gap-3 bg-paper p-4 brutal-border brutal-shadow-sm"
          >
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <span className="bg-ink px-2 py-0.5 font-mono text-xs font-bold text-brand-yellow">
                  #{cat.sort_order}
                </span>
                <h3 className="font-display text-lg uppercase">{cat.name}</h3>
                <span className="bg-brand-cyan px-2 py-0.5 font-mono text-[11px] font-bold uppercase brutal-border">
                  {cat.card_style}
                </span>
              </div>
              {cat.tagline ? (
                <p className="mt-1 text-xs font-medium text-muted-foreground">{cat.tagline}</p>
              ) : null}
            </div>
            <div className="flex gap-2">
              <Button type="button" size="sm" variant="outline" onClick={() => startEdit(cat)}>
                <Pencil className="h-3.5 w-3.5" />
                Edit
              </Button>
              <Button
                type="button"
                size="sm"
                variant="destructive"
                onClick={() => onDelete(cat.id)}
              >
                <Trash2 className="h-3.5 w-3.5" />
                Delete
              </Button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
