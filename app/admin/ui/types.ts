export type AdminRole = "admin" | "editor";

export type Category = {
  slug: string;
  title: string;
  sort_order: number;
};

export type Project = {
  id: string;
  category_slug: string;
  title: string;
  subtitle: string;
  dir: string;
  cover: string;
  images: string[];
  description: string[];
  video: string;
  sort_order: number;
  published: boolean;
  categories?: { title: string } | null;
};

export type SpecRow = {
  id: string;
  label: string;
  value: string;
};

export type WorkspaceNav =
  | "overview"
  | "projects"
  | "categories"
  | "media"
  | "storage";

export type EditorSectionId =
  | "details"
  | "cover"
  | "gallery"
  | "overview"
  | "specs"
  | "video"
  | "publishing";

export type EditableFieldKey =
  | "title"
  | "subtitle"
  | "category_slug"
  | "dir"
  | "cover"
  | "images"
  | "overview"
  | "specs"
  | "video"
  | "published"
  | "sort_order";

export const DEFAULT_SPEC_LABELS = [
  "Location",
  "Client",
  "Year",
  "Area",
  "Materials",
  "Photography and Videography",
] as const;

export function slugifyDir(input: string): string {
  return input
    .trim()
    .replace(/[^a-zA-Z0-9\s-_]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

export function slugifyCategory(input: string): string {
  return input
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s_]/g, "")
    .replace(/\s+/g, "_")
    .replace(/_+/g, "_")
    .replace(/^_|_$/g, "");
}

export function normalizeVideoUrl(input: string): string {
  const raw = input.trim();
  if (!raw) return "";
  try {
    const url = new URL(raw);
    if (url.hostname.includes("youtu.be")) {
      const id = url.pathname.replace("/", "");
      return id ? `https://www.youtube-nocookie.com/embed/${id}` : raw;
    }
    if (url.hostname.includes("vimeo.com")) {\n      const id = url.pathname.split("/").filter(Boolean).find((part) => /^\\d+$/.test(part));\n      return id ? `https://player.vimeo.com/video/${id}` : raw;\n    }\n    if (url.hostname.includes("youtube.com")) {
      const v = url.searchParams.get("v");
      if (v) return `https://www.youtube-nocookie.com/embed/${v}`;
      if (url.pathname.startsWith("/embed/")) {
        return `https://www.youtube-nocookie.com${url.pathname}`;
      }
    }
    return raw;
  } catch {
    return raw;
  }
}

export function splitDescription(lines: string[]): {
  overview: string;
  specs: SpecRow[];
} {
  const overviewParts: string[] = [];
  const specs: SpecRow[] = [];

  for (const rawLine of lines || []) {
    const line = rawLine.trim();
    if (!line) continue;
    const match = line.match(/^\s*([^:\n-]+?)(?:\s*:\s*|\s+-\s+)(.+)$/);
    if (match && match[1].trim().length <= 42) {
      specs.push({
        id: `spec_${specs.length}_${Math.random().toString(36).slice(2, 7)}`,
        label: match[1].trim(),
        value: match[2].trim(),
      });
    } else {
      overviewParts.push(line);
    }
  }

  return {
    overview: overviewParts.join("\n\n"),
    specs,
  };
}

export function serializeDescription(overview: string, specs: SpecRow[]): string[] {
  const out: string[] = [];
  const paragraphs = overview
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  out.push(...paragraphs);

  for (const row of specs) {
    const label = row.label.trim();
    const value = row.value.trim();
    if (label && value) {
      out.push(`${label}: ${value}`);
    }
  }
  return out;
}

export function getPublicProjectUrl(categorySlug: string, dir: string): string {
  const slug = dir
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `/project/${categorySlug}/${slug || encodeURIComponent(dir)}`;
}
