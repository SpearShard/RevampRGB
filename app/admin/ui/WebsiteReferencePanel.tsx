"use client";

import React, { useState } from "react";
import { Monitor, Smartphone, X } from "lucide-react";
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
};

type FieldMapping = {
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
    field: "title",
    title: "Project Title",
    surfaceName: "Detail Hero & Directory",
    explanation:
      "Controls the main display heading on the project detail page and the clickable project name in the directory.",
    accentColor: "#E5484D",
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
    field: "subtitle",
    title: "Project Subtitle",
    surfaceName: "Detail Hero Subtitle",
    explanation:
      "Appears directly beneath the main project heading on the detail page and provides secondary context on directory hover.",
    accentColor: "#30A46C",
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
    field: "category_slug",
    title: "Category",
    surfaceName: "Directory Grouping",
    explanation:
      "Assigns the project to its discipline group in the Projects directory and sets the category label on the detail page.",
    accentColor: "#3E63DD",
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
    field: "dir",
    title: "URL Key",
    surfaceName: "Public Route",
    explanation:
      "Generates the permanent URL path segment (/project/[category]/[project]) used to open and share this project.",
    accentColor: "#E5E7EB",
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
    field: "cover",
    title: "Cover Image",
    surfaceName: "Directory Hover Card",
    explanation:
      "Displayed as the floating hover-card preview in the Projects directory and used as the primary visual anchor.",
    accentColor: "#E5484D",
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
    field: "images",
    title: "Gallery Images",
    surfaceName: "Detail Media & Lightbox",
    explanation:
      "Populates the main hero media frame, the full-width editorial image sequence, and the interactive zoom lightbox.",
    accentColor: "#30A46C",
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
    field: "overview",
    title: "Project Overview",
    surfaceName: "Detail Narrative Column",
    explanation:
      "Renders as the main editorial narrative paragraphs in the left column of the project detail page.",
    accentColor: "#3E63DD",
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
    field: "specs",
    title: "Specifications",
    surfaceName: "Metadata & Credits",
    explanation:
      "Formats structured Label: Value rows (Location, Client, Year, Area, Materials, Credits) inside the specification block.",
    accentColor: "#E5E7EB",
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
    field: "video",
    title: "Video Embed",
    surfaceName: "Detail Video Showcase",
    explanation:
      "Embeds a full-width widescreen YouTube player directly inside the project detail page when a URL is provided.",
    accentColor: "#E5484D",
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
    field: "published",
    title: "Publication Status",
    surfaceName: "Public Visibility",
    explanation:
      "Controls whether the project is live in the public Projects directory and accessible via its public route, or kept as a draft.",
    accentColor: "#30A46C",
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
    field: "sort_order",
    title: "Sort Order",
    surfaceName: "Category Listing Position",
    explanation:
      "Sets the numerical rank of this project inside its category list. Lower numbers appear higher in the directory.",
    accentColor: "#3E63DD",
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
  "sort_order",
  "cover",
  "images",
  "overview",
  "specs",
  "video",
  "published",
];

type Props = {
  activeField: EditableFieldKey;
  onSelectField: (field: EditableFieldKey) => void;
  onClose?: () => void;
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
  onClose,
  values,
}: Props) {
  const [viewport, setViewport] = useState<ViewportMode>("desktop");
  const mapping = FIELD_MAPPINGS[activeField];
  const spec = viewport === "desktop" ? mapping.desktop : mapping.mobile;
  const vbWidth = viewport === "desktop" ? 1440 : 390;
  const vbHeight = viewport === "desktop" ? 900 : 844;

  const targetCx = spec.target.x + spec.target.w / 2;
  const targetCy = spec.target.y + spec.target.h / 2;
  const dx = targetCx - spec.marker.x;
  const dy = targetCy - spec.marker.y;

  let endX = targetCx;
  let endY = targetCy;
  if (Math.abs(dx) > Math.abs(dy)) {
    endX = dx > 0 ? spec.target.x : spec.target.x + spec.target.w;
    endY = targetCy;
  } else {
    endX = targetCx;
    endY = dy > 0 ? spec.target.y : spec.target.y + spec.target.h;
  }

  let liveReadout = "";
  if (activeField === "title") liveReadout = values.title || "Untitled Project";
  else if (activeField === "subtitle") liveReadout = values.subtitle || "None";
  else if (activeField === "category_slug") {
    liveReadout = values.categoryTitle || values.category_slug || "Unassigned";
  } else if (activeField === "dir") {
    liveReadout = getPublicProjectUrl(values.category_slug, values.dir || values.title);
  } else if (activeField === "cover") {
    liveReadout = values.cover ? "Cover image set" : "No cover image";
  } else if (activeField === "images") {
    liveReadout = `${values.imagesCount} gallery ${
      values.imagesCount === 1 ? "image" : "images"
    }`;
  } else if (activeField === "overview") {
    liveReadout = `${values.overviewLength} characters`;
  } else if (activeField === "specs") {
    liveReadout = `${values.specsCount} specification rows`;
  } else if (activeField === "video") {
    liveReadout = values.video ? values.video : "No video linked";
  } else if (activeField === "published") {
    liveReadout = values.published ? "Published (live)" : "Draft (hidden)";
  } else if (activeField === "sort_order") {
    liveReadout = `Position #${values.sort_order}`;
  }

  return (
    <aside className="rounded-xl bg-[#15171B] overflow-hidden ring-1 ring-white/[0.07]">
      {/* Header */}
      <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-3">
        <div className="min-w-0">
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#9CA3AF]">
            Website Reference
          </p>
          <p className="truncate text-[13px] font-medium text-[#F2F4F7]">
            {spec.targetLabel}
          </p>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          <div className="flex items-center rounded-lg bg-[#0B0C0E] p-0.5 ring-1 ring-inset ring-white/[0.08]">
            <button
              type="button"
              onClick={() => setViewport("desktop")}
              aria-label="Desktop screenshot"
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs transition-colors ${
                viewport === "desktop"
                  ? "bg-[#1C1F24] text-[#F2F4F7]"
                  : "text-[#6B7280] hover:text-[#D1D5DB]"
              }`}
            >
              <Monitor className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Desktop</span>
            </button>
            <button
              type="button"
              onClick={() => setViewport("mobile")}
              aria-label="Mobile screenshot"
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 text-xs transition-colors ${
                viewport === "mobile"
                  ? "bg-[#1C1F24] text-[#F2F4F7]"
                  : "text-[#6B7280] hover:text-[#D1D5DB]"
              }`}
            >
              <Smartphone className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">Mobile</span>
            </button>
          </div>

          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Close reference preview"
              className="rounded-md p-1.5 text-[#6B7280] transition-colors hover:bg-white/[0.06] hover:text-[#F2F4F7]"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>

      {/* Annotated Screenshot */}
      <div className="bg-[#0B0C0E] p-3">
        <div
          className={`relative mx-auto overflow-hidden rounded-lg ring-1 ring-white/[0.08] ${
            viewport === "desktop" ? "aspect-[16/10] w-full" : "aspect-[390/844] max-w-[220px]"
          }`}
        >
          <img
            src={spec.screenshot}
            alt={`${mapping.title} on ${viewport} website`}
            className="h-full w-full object-cover object-top"
          />

          <svg
            viewBox={`0 0 ${vbWidth} ${vbHeight}`}
            className="pointer-events-none absolute inset-0 h-full w-full"
            preserveAspectRatio="none"
          >
            <defs>
              <marker
                id={`arrow-${mapping.field}-${viewport}`}
                markerWidth="8"
                markerHeight="8"
                refX="6"
                refY="4"
                orient="auto"
              >
                <path d="M0,1 L7,4 L0,7 Z" fill={mapping.accentColor} />
              </marker>
              <mask id={`cutout-${mapping.field}-${viewport}`}>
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

            <rect
              width={vbWidth}
              height={vbHeight}
              fill="rgba(0,0,0,0.45)"
              mask={`url(#cutout-${mapping.field}-${viewport})`}
            />

            <rect
              x={spec.target.x}
              y={spec.target.y}
              width={spec.target.w}
              height={spec.target.h}
              rx={viewport === "desktop" ? 10 : 8}
              fill={`${mapping.accentColor}16`}
              stroke={mapping.accentColor}
              strokeWidth={viewport === "desktop" ? 3 : 2.5}
            />

            <line
              x1={spec.marker.x}
              y1={spec.marker.y}
              x2={endX}
              y2={endY}
              stroke={mapping.accentColor}
              strokeWidth={viewport === "desktop" ? 3 : 2.2}
              strokeDasharray={viewport === "desktop" ? "6 4" : "4 3"}
              markerEnd={`url(#arrow-${mapping.field}-${viewport})`}
            />

            <circle
              cx={spec.marker.x}
              cy={spec.marker.y}
              r={viewport === "desktop" ? 10 : 7}
              fill="#0B0C0E"
              stroke={mapping.accentColor}
              strokeWidth={viewport === "desktop" ? 3 : 2}
            />
          </svg>
        </div>
      </div>

      {/* Explanation & Live Readout */}
      <div className="space-y-3 border-t border-white/[0.07] px-4 py-3.5">
        <p className="text-[13px] leading-relaxed text-[#9CA3AF]">
          {mapping.explanation}
        </p>

        <div className="rounded-lg bg-[#101215] px-3 py-2">
          <p className="text-[11px] font-medium uppercase tracking-[0.08em] text-[#6B7280]">
            Current Value
          </p>
          <p className="mt-0.5 truncate text-[13px] text-[#E5E7EB]">
            {liveReadout}
          </p>
        </div>

        <div className="pt-1">
          <label
            htmlFor="ref-field-select"
            className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.08em] text-[#6B7280]"
          >
            Inspect Field
          </label>
          <select
            id="ref-field-select"
            value={activeField}
            onChange={(e) => onSelectField(e.target.value as EditableFieldKey)}
            className="w-full rounded-lg bg-[#101215] px-3 py-2 text-[13px] text-[#E5E7EB] ring-1 ring-inset ring-white/[0.08] focus:outline-none focus:ring-2 focus:ring-white/30"
          >
            {MAPPING_ORDER.map((key) => {
              const item = FIELD_MAPPINGS[key];
              return (
                <option key={key} value={key}>
                  {item.title} — {item.surfaceName}
                </option>
              );
            })}
          </select>
        </div>
      </div>
    </aside>
  );
}
