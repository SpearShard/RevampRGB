import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type CategoryRow = { slug: string; title: string; sort_order: number };
type ProjectRow = {
  category_slug: string;
  title: string;
  subtitle: string;
  dir: string;
  cover: string;
  images: string[];
  description: string[];
  video: string | null;
  sort_order: number;
};

export async function GET() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.replace(/\/$/, "");
  const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!url || !key) {
    return NextResponse.json({ error: "Project content is not configured." }, { status: 503 });
  }

  const headers = { apikey: key, Authorization: `Bearer ${key}` };
  try {
    const [categoryResponse, projectResponse] = await Promise.all([
      fetch(`${url}/rest/v1/categories?select=slug,title,sort_order&order=sort_order.asc`, {
        headers, cache: "no-store",
      }),
      fetch(`${url}/rest/v1/projects?select=category_slug,title,subtitle,dir,cover,images,description,video,sort_order&published=eq.true&order=category_slug.asc,sort_order.asc`, {
        headers, cache: "no-store",
      }),
    ]);

    if (!categoryResponse.ok || !projectResponse.ok) {
      return NextResponse.json({ error: "Could not load published projects." }, { status: 502 });
    }

    const categories = await categoryResponse.json() as CategoryRow[];
    const projects = await projectResponse.json() as ProjectRow[];
    const result: Record<string, { title: string; projects: Omit<ProjectRow, "category_slug" | "sort_order">[] }> = {};

    for (const category of categories) {
      result[category.slug] = { title: category.title, projects: [] };
    }
    for (const project of projects) {
      const category = result[project.category_slug];
      if (!category) continue;
      category.projects.push({
        title: project.title, subtitle: project.subtitle, dir: project.dir,
        cover: project.cover, images: project.images, description: project.description,
        video: project.video,
      });
    }

    return NextResponse.json({ categories: result }, {
      headers: { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" },
    });
  } catch {
    return NextResponse.json({ error: "Could not connect to the project database." }, { status: 502 });
  }
}
