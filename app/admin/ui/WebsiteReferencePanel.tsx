"use client";

import React, { useState } from "react";
import { Monitor, Smartphone, Eye } from "lucide-react";
import type { EditableFieldKey } from "./types";
import { getPublicProjectUrl } from "./types";

type ViewportMode = "desktop" | "mobile";

type Rect = { x: number; y: number; w: number; h: number };
type Point = { x: number; y: number };

type AnnotationSpec = {
  screenshot: string;
  target: Rect;
  marker: Point;
  targetLabel: string;
  secondaryTarget?: Rect;
};

type FieldMapping = {
  code: string;
  field: EditableFieldKey;
  title: string;
  surfaceName: string;
  explanation: string;
  accentColor: string;
  desktop: AnnotationSpec;
  mobile: AnnotationSpec;
};

export const FIELD_MAPPINGS: Record<EditableFieldKey, FieldMapping> = {
  title: {
    code: "A",
    field: "title",
    title: "Project Title",
    surfaceName: "Detail Hero & Directory",
    explanation:
      "Controls the main display heading on the project detail page and the clickable project name in the Projects directory.",
    accentColor: "#ff2433",
    desktop: {
      screenshot: "/admin/reference/desktop-detail-top.png",
      target: { x: 44, y: 500, w: 552, h: 124 },
      marker: { x: 200, y: 390 },
      targetLabel: "Main Project Heading",
    },
    mobile: {
      screenshot: "/admin/reference/mobile-detail-top.png",
      target: { x: 16, y: 420, w: 358, h: 90 },
      marker: { x: 195, y: 330 },
      targetLabel: "Mobile Project Heading",
    },
  },
  subtitle: {
    code: "B",
    field: "subtitle",
    title: "Project Subtitle",
    surfaceName: "Detail Hero Subtitle",
    explanation:
      "Appears directly beneath the main project heading on the detail page and provides secondary context on directory hover.",
    accentColor: "#1ff261",
    desktop: {
      screenshot: "/admin/reference/desktop-detail-top.png",
      target: { x: 44, y: 626, w: 552, h: 46 },
      marker: { x: 260, y: 745 },
      targetLabel: "Subtitle Below Heading",
    },
    mobile: {
      screenshot: "/admin/reference/mobile-detail-top.png",
      target: { x: 16, y: 516, w: 358, h: 44 },
      marker: { x: 195, y: 635 },
      targetLabel: "Mobile Subtitle",
    },
  },
  category_slug: {
    code: "C",
    field: "category_slug",
    title: "Category",
    surfaceName: "Directory Grouping & Badge",
    explanation:
      "Assigns the project to its numbered discipline group in the Projects directory and sets the category label on the detail page.",
    accentColor: "#3b82f6",
    desktop: {
      screenshot: "/admin/reference/desktop-directory.png",
      target: { x: 16, y: 270, w: 310, h: 230 },
      marker: { x: 470, y: 310 },
      targetLabel: "Category Navigation Group",
    },
    mobile: {
      screenshot: "/admin/reference/mobile-directory.png",
      target: { x: 14, y: 170, w: 362, h: 250 },
      marker: { x: 195, y: 105 },
      targetLabel: "Mobile Category Grouping",
    },
  },
  dir: {
    code: "D",
    field: "dir",
    title: "URL Directory Key",
    surfaceName: "Browser Route & Slug",
    explanation:
      "Generates the permanent URL path segment (/project/[category]/[project]) used to open and share this project.",
    accentColor: "#e4e4e7",
    desktop: {
      screenshot: "/admin/reference/desktop-detail-top.png",
      target: { x: 1160, y: 110, w: 228, h: 42 },
      marker: { x: 930, y: 131 },
      targetLabel: "Category & Project Route",
    },
    mobile: {
      screenshot: "/admin/reference/mobile-detail-top.png",
      target: { x: 180, y: 84, w: 196, h: 36 },
      marker: { x: 96, y: 102 },
      targetLabel: "Route Breadcrumb",
    },
  },
  cover: {
    code: "E",
    field: "cover",
    title: "Cover Image",
    surfaceName: "Directory Hover Card & Hero",
    explanation:
      "Displayed as the floating hover-card preview in the Projects directory and used as the primary visual anchor.",
    accentColor: "#ff2433",
    desktop: {
      screenshot: "/admin/reference/desktop-directory.png",
      target: { x: 660, y: 150, w: 710, h: 550 },
      marker: { x: 480, y: 240 },
      targetLabel: "Directory Hover Preview",
    },
    mobile: {
      screenshot: "/admin/reference/mobile-directory.png",
      target: { x: 24, y: 440, w: 342, h: 250 },
      marker: { x: 195, y: 375 },
      targetLabel: "Mobile Cover Preview",
    },
  },
  images: {
    code: "F",
    field: "images",
    title: "Gallery Images",
    surfaceName: "Detail Media & Lightbox",
    explanation:
      "Populates the main hero media frame, the full-width editorial image sequence, and the interactive zoom lightbox.",
    accentColor: "#1ff261",
    desktop: {
      screenshot: "/admin/reference/desktop-detail-top.png",
      target: { x: 618, y: 178, w: 774, h: 492 },
      marker: { x: 460, y: 260 },
      targetLabel: "Main Gallery & Lightbox",
    },
    mobile: {
      screenshot: "/admin/reference/mobile-detail-top.png",
      target: { x: 16, y: 130, w: 358, h: 270 },
      marker: { x: 195, y: 70 },
      targetLabel: "Mobile Gallery Stack",
    },
  },
  overview: {
    code: "G",
    field: "overview",
    title: "Project Overview",
    surfaceName: "Detail Narrative Column",
    explanation:
      "Renders as the main editorial narrative paragraphs in the left column of the project detail page.",
    accentColor: "#3b82f6",
    desktop: {
      screenshot: "/admin/reference/desktop-detail-specs.png",
      target: { x: 44, y: 80, w: 780, h: 360 },
      marker: { x: 960, y: 180 },
      targetLabel: "Editorial Narrative",
    },
    mobile: {
      screenshot: "/admin/reference/mobile-detail-specs.png",
      target: { x: 16, y: 60, w: 358, h: 260 },
      marker: { x: 195, y: 370 },
      targetLabel: "Mobile Narrative",
    },
  },
  specs: {
    code: "H",
    field: "specs",
    title: "Project Specifications",
    surfaceName: "Metadata & Credits Card",
    explanation:
      "Formats structured Label: Value rows (Location, Client, Year, Area, Materials, Credits) inside the detail specification block.",
    accentColor: "#e4e4e7",
    desktop: {
      screenshot: "/admin/reference/desktop-detail-specs.png",
      target: { x: 955, y: 82, w: 438, h: 536 },
      marker: { x: 780, y: 240 },
      targetLabel: "Specifications & Credits",
    },
    mobile: {
      screenshot: "/admin/reference/mobile-detail-specs.png",
      target: { x: 16, y: 340, w: 358, h: 260 },
      marker: { x: 195, y: 280 },
      targetLabel: "Mobile Specifications",
    },
  },
  video: {
    code: "I",
    field: "video",
    title: "Embedded Video",
    surfaceName: "Detail Video Showcase",
    explanation:
      "Embeds a full-width widescreen YouTube film player directly inside the project detail page when a URL is provided.",
    accentColor: "#ff2433",
    desktop: {
      screenshot: "/admin/reference/desktop-detail-video.png",
      target: { x: 48, y: 68, w: 1344, h: 764 },
      marker: { x: 720, y: 855 },
      targetLabel: "Widescreen Video Player",
    },
    mobile: {
      screenshot: "/admin/reference/mobile-detail-specs.png",
      target: { x: 16, y: 580, w: 358, h: 210 },
      marker: { x: 195, y: 515 },
      targetLabel: "Mobile Video Player",
    },
  },
  published: {
    code: "J",
    field: "published",
    title: "Publication Status",
    surfaceName: "Public Portfolio Visibility",
    explanation:
      "Controls whether the project is live in the public Projects directory and accessible via its public route, or kept as a CMS draft.",
    accentColor: "#1ff261",
    desktop: {
      screenshot: "/admin/reference/desktop-directory.png",
      target: { x: 46, y: 748, w: 280, h: 72 },
      marker: { x: 480, y: 784 },
      targetLabel: "Visible in Live Directory",
    },
    mobile: {
      screenshot: "/admin/reference/mobile-directory.png",
      target: { x: 16, y: 420, w: 358, h: 120 },
      marker: { x: 195, y: 350 },
      targetLabel: "Mobile Directory Visibility",
    },
  },
  sort_order: {
    code: "K",
    field: "sort_order",
    title: "Sort Order",
    surfaceName: "Category Listing Position",
    explanation:
      "Sets the numerical rank of this project inside its category list. Lower numbers appear higher in the directory.",
    accentColor: "#3b82f6",
    desktop: {
      screenshot: "/admin/reference/desktop-directory.png",
      target: { x: 46, y: 314, w: 278, h: 112 },
      marker: { x: 470, y: 370 },
      targetLabel: "Ordered Position in Category",
    },
    mobile: {
      screenshot: "/admin/reference/mobile-directory.png",
      target: { x: 16, y: 240, w: 358, h: 160 },
      marker: { x: 195, y: 170 },
      targetLabel: "Mobile List Order",
    },
  },
};

const MAPPING_ORDER: EditableFieldKey[] = [
  "title",
  "subtitle",
  "category_slug",
  "dir",
  "cover",
  "images",
  "overview",
  "specs",
  "video",
  "published",
  "sort_order",
];

type Props = {
  activeField: EditableFieldKey;
  onSelectField: (field: EditableFieldKey) => void;
  values: {
    title: string;
    subtitle: string;
    category_slug: string;
    categoryTitle: string;
    dir: string;
    cover: string;
    imagesCount: number;
    overviewLength: number;
    specsCount: number;
    video: string;
    published: boolean;
    sort_order: number;
  };
};

export default function WebsiteReferencePanel({
  activeField,
  onSelectField,
  values,
}: Props) {
  const [viewport, setViewport] = useState<ViewportMode>("desktop");
  const mapping = FIELD_MAPPINGS[activeField];
  const spec = viewport === "desktop" ? mapping.desktop : mapping.mobile;
  const vbWidth = viewport === "desktop" ? 1440 : 390;
  const vbHeight = viewport === "desktop" ? 900 : 844;

  // Arrow from marker center to closest edge center of target rect
  const targetCx = spec.target.x + spec.target.w / 2;
  const targetCy = spec.target.y + spec.target.h / 2;
  const dx = targetCx - spec.marker.x;
  const dy = targetCy - spec.marker.y;

  let endX = targetCx;
  let endY = targetCy;
  if (Math.abs(dx) > Math.abs(dy)) {
    endX = dx > 0 ? spec.target.x - 6 : spec.target.x + spec.target.w + 6;
    endY = Math.max(
      spec.target.y + 12,
      Math.min(spec.target.y + spec.target.h - 12, spec.marker.y)
    );
  } else {
    endY = dy > 0 ? spec.target.y - 6 : spec.target.y + spec.target.h + 6;
    endX = Math.max(
      spec.target.x + 12,
      Math.min(spec.target.x + spec.target.w - 12, spec.marker.x)
    );
  }

  const routePreview = getPublicProjectUrl(
    values.category_slug || "category",
    values.dir || "project-slug"
  );

  let liveReadout = "";
  switch (activeField) {
    case "title":
      liveReadout = values.title || "Untitled Project";
      break;
    case "subtitle":
      liveReadout = values.subtitle || "No subtitle set";
      break;
    case "category_slug":
      liveReadout = values.categoryTitle || values.category_slug || "Unassigned";
      break;
    case "dir":
      liveReadout = routePreview;
      break;
    case "cover":
      liveReadout = values.cover ? "Cover image assigned" : "No cover image yet";
      break;
    case "images":
      liveReadout = `${values.imagesCount} gallery ${values.imagesCount === 1 ? "image" : "images"}`;
      break;
    case "overview":
      liveReadout =
        values.overviewLength > 0
          ? `${values.overviewLength} characters`
          : "No narrative written";
      break;
    case "specs":
      liveReadout = `${values.specsCount} specification ${values.specsCount === 1 ? "row" : "rows"}`;
      break;
    case "video":
      liveReadout = values.video ? values.video : "No video attached";
      break;
    case "published":
      liveReadout = values.published
        ? "Published (Visible on live site)"
        : "Draft (Hidden from public)";
      break;
    case "sort_order":
      liveReadout = `Rank #${values.sort_order} in ${values.categoryTitle || "category"}`;
      break;
  }

  return (
    <aside className="rounded-xl border border-white/[0.08] bg-[#0d0d10] overflow-hidden">
      {/* Panel Header */}
      <div className="flex items-center justify-between gap-3 border-b border-white/[0.06] px-4 py-3">
        <div className="flex items-center gap-2.5 min-w-0">
          <Eye className="h-4 w-4 text-zinc-400 shrink-0" />
          <div className="min-w-0">
            <p className="text-[11px] uppercase tracking-[0.16em] text-zinc-500">
              Website Reference
            </p>
            <p className="truncate text-sm font-medium text-zinc-100">
              {mapping.code}. {mapping.title}
            </p>
          </div>
        </div>

        {/* Desktop / Mobile Toggle */}
        <div className="flex items-center rounded-lg border border-white/[0.08] bg-[#141418] p-0.5 shrink-0">
          <button
            type="button"
            onClick={() => setViewport("desktop")}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition-all duration-200 ${
              viewport === "desktop"
                ? "bg-white/[0.1] text-white"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Monitor className="h-3.5 w-3.5" />
            <span>Desktop</span>
          </button>
          <button
            type="button"
            onClick={() => setViewport("mobile")}
            className={`flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition-all duration-200 ${
              viewport === "mobile"
                ? "bg-white/[0.1] text-white"
                : "text-zinc-400 hover:text-zinc-200"
            }`}
          >
            <Smartphone className="h-3.5 w-3.5" />
            <span>Mobile</span>
          </button>
        </div>
      </div>

      {/* Annotated Screenshot Viewport */}
      <div className="bg-[#070709] p-3">
        <div
          className={`relative mx-auto overflow-hidden rounded-lg border border-white/[0.08] bg-black transition-all duration-300 ${
            viewport === "desktop" ? "w-full aspect-[16/10]" : "w-[230px] aspect-[390/844]"
          }`}
        >
          <img
            src={spec.screenshot}
            alt={`${mapping.title} on RGB ${viewport} website`}
            className="h-full w-full object-cover object-top select-none transition-opacity duration-300"
          />

          {/* Responsive SVG Annotation Layer */}
          <svg
            viewBox={`0 0 ${vbWidth} ${vbHeight}`}
            preserveAspectRatio="xMidYMin slice"
            className="pointer-events-none absolute inset-0 h-full w-full"
          >
            <defs>
              <marker
                id={`arrow-${mapping.code}-${viewport}`}
                markerWidth="8"
                markerHeight="8"
                refX="6"
                refY="4"
                orient="auto"
              >
                <path
                  d="M 0 1 L 7 4 L 0 7 z"
                  fill={mapping.accentColor}
                />
              </marker>
              <mask id={`cutout-${mapping.code}-${viewport}`}>
                <rect width={vbWidth} height={vbHeight} fill="white" />
                <rect
                  x={spec.target.x}
                  y={spec.target.y}
                  width={spec.target.w}
                  height={spec.target.h}
                  rx={viewport === "desktop" ? 10 : 8}
                  fill="black"
                />
              </mask>
            </defs>

            {/* Subtle dark scrim outside target */}
            <rect
              width={vbWidth}
              height={vbHeight}
              fill="rgba(0,0,0,0.42)"
              mask={`url(#cutout-${mapping.code}-${viewport})`}
            />

            {/* Highlighted target box */}
            <rect
              x={spec.target.x}
              y={spec.target.y}
              width={spec.target.w}
              height={spec.target.h}
              rx={viewport === "desktop" ? 10 : 8}
              fill={`${mapping.accentColor}14`}
              stroke={mapping.accentColor}
              strokeWidth={viewport === "desktop" ? 3 : 2.5}
            />

            {/* Directional arrow */}
            <line
              x1={spec.marker.x}
              y1={spec.marker.y}
              x2={endX}
              y2={endY}
              stroke={mapping.accentColor}
              strokeWidth={viewport === "desktop" ? 3 : 2.2}
              strokeDasharray={viewport === "desktop" ? "6 4" : "4 3"}
              markerEnd={`url(#arrow-${mapping.code}-${viewport})`}
            />

            {/* Numbered Marker Badge */}
            <g transform={`translate(${spec.marker.x}, ${spec.marker.y})`}>
              <circle
                r={viewport === "desktop" ? 22 : 16}
                fill="#09090b"
                stroke={mapping.accentColor}
                strokeWidth={viewport === "desktop" ? 3 : 2.2}
              />
              <text
                textAnchor="middle"
                dominantBaseline="central"
                fill="#ffffff"
                fontSize={viewport === "desktop" ? 18 : 13}
                fontWeight="600"
              >
                {mapping.code}
              </text>
            </g>
          </svg>
        </div>
      </div>

      {/* Explanation & Live Readout */}
      <div className="space-y-3 border-t border-white/[0.06] px-4 py-3.5">
        <div className="flex items-center justify-between gap-2">
          <span className="text-xs font-medium text-zinc-200">
            {spec.targetLabel}
          </span>
          <span className="text-[11px] text-zinc-500">{mapping.surfaceName}</span>
        </div>

        <p className="text-xs leading-relaxed text-zinc-400">
          {mapping.explanation}
        </p>

        {/* Live Field Value Preview */}
        <div className="rounded-lg border border-white/[0.06] bg-[#131317] px-3 py-2">
          <p className="text-[10px] uppercase tracking-[0.14em] text-zinc-500">
            Current Value
          </p>
          <p className="mt-0.5 truncate text-xs text-zinc-200 font-mono">
            {liveReadout}
          </p>
        </div>

        {/* Quick Field Mapping Index (A–K) */}
        <div className="pt-1">
          <p className="mb-1.5 text-[10px] uppercase tracking-[0.14em] text-zinc-500">
            Inspect Field Mapping
          </p>
          <div className="flex flex-wrap gap-1">
            {MAPPING_ORDER.map((key) => {
              const item = FIELD_MAPPINGS[key];
              const isActive = key === activeField;
              return (
                <button
                  key={key}
                  type="button"
                  title={`${item.code}. ${item.title}`}
                  onClick={() => onSelectField(key)}
                  className={`h-6 min-w-[26px] rounded px-1.5 text-[11px] font-medium transition-all duration-150 ${
                    isActive
                      ? "bg-white text-black"
                      : "border border-white/[0.08] bg-[#141418] text-zinc-400 hover:border-white/[0.2] hover:text-zinc-200"
                  }`}
                >
                  {item.code}
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </aside>
  );
}
