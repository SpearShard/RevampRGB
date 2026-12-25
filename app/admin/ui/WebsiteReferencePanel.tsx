"use client";

import React, { useEffect, useState } from "react";
import { Monitor, Smartphone, X, Maximize2, Eye, MapPin } from "lucide-react";
import type { EditableFieldKey, SpecRow } from "./types";
import { getPublicProjectUrl, normalizeVideoUrl } from "./types";
import Select from "./Select";

type ViewportMode = "desktop" | "mobile";
type PreviewTab = "live" | "map";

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

type PreviewValues = {
  title: string;
  subtitle: string;
  category_slug: string;
  categoryTitle: string;
  dir: string;
  cover: string;
  images: string[];
  overview: string;
  specs: SpecRow[];
  video: string;
  published: boolean;
  sort_order: number;
};

type Props = {
  activeField: EditableFieldKey;
  onSelectField: (field: EditableFieldKey) => void;
  onClose?: () => void;
  values: PreviewValues;
};

function LiveProjectPreview({
  values,
  activeField,
  viewport,
  expanded,
}: {
  values: PreviewValues;
  activeField: EditableFieldKey;
  viewport: ViewportMode;
  expanded: boolean;
}) {
  const paragraphs = values.overview
    .split(/\n+/)
    .map((p) => p.trim())
    .filter(Boolean);
  const validSpecs = values.specs.filter((s) => s.label.trim() && s.value.trim());
  const normalizedVideo = normalizeVideoUrl(values.video);
  const heroImage = values.cover || values.images[0] || "";
  const galleryImages =
    values.images.length > 0 ? values.images : heroImage ? [heroImage] : [];
  const publicUrl = getPublicProjectUrl(
    values.category_slug,
    values.dir || values.title
  );

  const ringIf = (fields: EditableFieldKey[]) =>
    fields.includes(activeField)
      ? "ring-2 ring-white/40 rounded-lg transition-all duration-150 ease-in"
      : "";

  return (
    <div
      className={`mx-auto overflow-y-auto rounded-lg bg-[#050507] text-[#F2F4F7] ring-1 ring-white/[0.08] ${
        viewport === "mobile"
          ? expanded
            ? "w-[390px] max-h-[82vh]"
            : "w-[260px] max-h-[460px]"
          : expanded
            ? "w-full max-h-[82vh]"
            : "w-full max-h-[460px]"
      }`}
    >
      {/* Simulated Public Top Bar */}
      <div className="sticky top-0 z-10 flex items-center justify-between border-b border-white/[0.07] bg-[#050507]/90 backdrop-blur-md px-4 py-2.5 text-[11px] text-[#9CA3AF]">
        <span className="truncate font-medium text-[#E5E7EB]">
          {values.categoryTitle || "Category"}
        </span>
        <span className={`truncate ${ringIf(["dir", "published"])}`}>
          {publicUrl}
        </span>
      </div>

      <div className={viewport === "mobile" ? "p-4 space-y-5" : "p-6 space-y-7"}>
        {/* Hero Grid */}
        <div
          className={
            viewport === "mobile"
              ? "space-y-4"
              : "grid grid-cols-[minmax(0,1fr)_1.15fr] gap-6 items-end"
          }
        >
          <div className="space-y-2">
            <p
              className={`text-[11px] uppercase tracking-[0.12em] text-[#6B7280] ${ringIf(
                ["category_slug", "sort_order"]
              )}`}
            >
              {values.categoryTitle || "Discipline"} · #{values.sort_order}
            </p>
            <h3
              className={`font-medium tracking-tight text-white ${
                expanded ? "text-2xl sm:text-3xl" : "text-lg"
              } ${ringIf(["title"])}`}
            >
              {values.title.trim() || "Untitled Project"}
            </h3>
            {values.subtitle.trim() && (
              <p
                className={`text-[#9CA3AF] ${
                  expanded ? "text-sm" : "text-xs"
                } ${ringIf(["subtitle"])}`}
              >
                {values.subtitle}
              </p>
            )}
          </div>

          <div
            className={`aspect-[16/10] w-full overflow-hidden rounded-lg bg-[#111216] ${ringIf(
              ["cover", "images"]
            )}`}
          >
            {heroImage ? (
              <img
                src={heroImage}
                alt={values.title || "Project cover"}
                className="h-full w-full object-cover"
              />
            ) : (
              <div className="flex h-full items-center justify-center text-xs text-[#6B7280]">
                No cover image
              </div>
            )}
          </div>
        </div>

        {/* Overview & Specifications */}
        <div
          className={
            viewport === "mobile"
              ? "space-y-5 border-t border-white/[0.07] pt-5"
              : "grid grid-cols-[minmax(0,1.2fr)_minmax(0,0.9fr)] gap-6 border-t border-white/[0.07] pt-6"
          }
        >
          <div className={`space-y-2.5 ${ringIf(["overview"])}`}>
            <p className="text-[11px] uppercase tracking-[0.1em] text-[#6B7280]">
              Overview
            </p>
            {paragraphs.length === 0 ? (
              <p className="text-xs text-[#6B7280]">
                No overview narrative added yet.
              </p>
            ) : (
              paragraphs.map((p, idx) => (
                <p
                  key={idx}
                  className={`${
                    expanded ? "text-[13px]" : "text-xs"
                  } leading-relaxed text-[#D1D5DB]`}
                >
                  {p}
                </p>
              ))
            )}
          </div>

          <div className={`space-y-2 ${ringIf(["specs"])}`}>
            <p className="text-[11px] uppercase tracking-[0.1em] text-[#6B7280]">
              Specifications
            </p>
            {validSpecs.length === 0 ? (
              <p className="text-xs text-[#6B7280]">No specifications added.</p>
            ) : (
              <div className="divide-y divide-white/[0.06] rounded-lg bg-[#0D0E12] px-3">
                {validSpecs.map((row) => (
                  <div
                    key={row.id}
                    className="flex items-baseline justify-between gap-3 py-2 text-xs"
                  >
                    <span className="text-[#6B7280] shrink-0">{row.label}</span>
                    <span className="text-right text-[#E5E7EB] truncate">
                      {row.value}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Gallery Sequence */}
        {galleryImages.length > 0 && (
          <div className={`space-y-2.5 ${ringIf(["images"])}`}>
            <p className="text-[11px] uppercase tracking-[0.1em] text-[#6B7280]">
              Gallery ({galleryImages.length})
            </p>
            <div
              className={`grid gap-2.5 ${
                viewport === "mobile" ? "grid-cols-1" : "grid-cols-2"
              }`}
            >
              {galleryImages.map((img, i) => (
                <div
                  key={`${img}-${i}`}
                  className="aspect-[16/10] overflow-hidden rounded-md bg-[#111216]"
                >
                  <img
                    src={img}
                    alt={`Gallery ${i + 1}`}
                    className="h-full w-full object-cover"
                  />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Video Section */}
        {normalizedVideo && (
          <div className={`space-y-2 ${ringIf(["video"])}`}>
            <p className="text-[11px] uppercase tracking-[0.1em] text-[#6B7280]">
              Video
            </p>
            <div className="aspect-video w-full overflow-hidden rounded-lg bg-[#111216]">
              <iframe
                src={normalizedVideo}
                title="Project video"
                className="h-full w-full"
                allowFullScreen
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export default function WebsiteReferencePanel({
  activeField,
  onSelectField,
  onClose,
  values,
}: Props) {
  const [viewport, setViewport] = useState<ViewportMode>("desktop");
  const [tab, setTab] = useState<PreviewTab>("live");
  const [expandedOpen, setExpandedOpen] = useState(false);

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

  useEffect(() => {
    if (!expandedOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setExpandedOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expandedOpen]);

  const fieldOptions = MAPPING_ORDER.map((key) => {
    const item = FIELD_MAPPINGS[key];
    return {
      value: key,
      label: item.title,
      description: item.surfaceName,
    };
  });

  const renderMapView = (expanded: boolean) => (
    <div className="bg-[#0B0C0E] p-3">
      <div
        className={`relative mx-auto overflow-hidden rounded-lg ring-1 ring-white/[0.08] ${
          viewport === "desktop"
            ? expanded
              ? "aspect-[16/10] w-full max-w-none"
              : "aspect-[16/10] w-full"
            : expanded
              ? "aspect-[390/844] w-full max-w-[390px]"
              : "aspect-[390/844] max-w-[230px]"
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
              id={`arrow-${mapping.field}-${viewport}-${expanded ? "lg" : "sm"}`}
              markerWidth="8"
              markerHeight="8"
              refX="6"
              refY="4"
              orient="auto"
            >
              <path d="M0,1 L7,4 L0,7 Z" fill={mapping.accentColor} />
            </marker>
            <mask
              id={`cutout-${mapping.field}-${viewport}-${expanded ? "lg" : "sm"}`}
            >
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
            mask={`url(#cutout-${mapping.field}-${viewport}-${expanded ? "lg" : "sm"})`}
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
            markerEnd={`url(#arrow-${mapping.field}-${viewport}-${expanded ? "lg" : "sm"})`}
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
  );

  return (
    <>
      <aside className="rounded-xl bg-[#15171B] overflow-hidden ring-1 ring-white/[0.07]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] px-4 py-3">
          <div className="flex items-center rounded-lg bg-[#0B0C0E] p-0.5 ring-1 ring-inset ring-white/[0.08]">
            <button
              type="button"
              onClick={() => setTab("live")}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition-colors duration-150 ease-in ${
                tab === "live"
                  ? "bg-[#1C1F24] text-[#F2F4F7] font-medium"
                  : "text-[#6B7280] hover:text-[#D1D5DB]"
              }`}
            >
              <Eye className="h-3.5 w-3.5" />
              <span>Live Preview</span>
            </button>
            <button
              type="button"
              onClick={() => setTab("map")}
              className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition-colors duration-150 ease-in ${
                tab === "map"
                  ? "bg-[#1C1F24] text-[#F2F4F7] font-medium"
                  : "text-[#6B7280] hover:text-[#D1D5DB]"
              }`}
            >
              <MapPin className="h-3.5 w-3.5" />
              <span>Site Map</span>
            </button>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <div className="flex items-center rounded-lg bg-[#0B0C0E] p-0.5 ring-1 ring-inset ring-white/[0.08]">
              <button
                type="button"
                onClick={() => setViewport("desktop")}
                title="Desktop viewport"
                aria-label="Desktop viewport"
                className={`rounded-md p-1.5 transition-colors duration-150 ease-in ${
                  viewport === "desktop"
                    ? "bg-[#1C1F24] text-[#F2F4F7]"
                    : "text-[#6B7280] hover:text-[#D1D5DB]"
                }`}
              >
                <Monitor className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewport("mobile")}
                title="Mobile viewport"
                aria-label="Mobile viewport"
                className={`rounded-md p-1.5 transition-colors duration-150 ease-in ${
                  viewport === "mobile"
                    ? "bg-[#1C1F24] text-[#F2F4F7]"
                    : "text-[#6B7280] hover:text-[#D1D5DB]"
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setExpandedOpen(true)}
              title="Expand preview"
              aria-label="Expand preview"
              className="rounded-md p-1.5 text-[#9CA3AF] transition-colors duration-150 ease-in hover:bg-white/[0.06] hover:text-[#F2F4F7]"
            >
              <Maximize2 className="h-4 w-4" />
            </button>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close preview"
                className="rounded-md p-1.5 text-[#6B7280] transition-colors duration-150 ease-in hover:bg-white/[0.06] hover:text-[#F2F4F7]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* Preview Surface */}
        {tab === "live" ? (
          <div className="bg-[#0B0C0E] p-3">
            <LiveProjectPreview
              values={values}
              activeField={activeField}
              viewport={viewport}
              expanded={false}
            />
          </div>
        ) : (
          renderMapView(false)
        )}

        {/* Context Footer */}
        <div className="space-y-3 border-t border-white/[0.07] px-4 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <span className="text-[13px] font-medium text-[#F2F4F7]">
              {spec.targetLabel}
            </span>
            <span className="text-xs text-[#6B7280]">{mapping.surfaceName}</span>
          </div>
          <p className="text-[13px] leading-relaxed text-[#9CA3AF]">
            {mapping.explanation}
          </p>

          <div className="pt-1">
            <label
              htmlFor="ref-field-select"
              className="mb-1.5 block text-[11px] font-medium uppercase tracking-[0.08em] text-[#6B7280]"
            >
              Inspect Field
            </label>
            <Select
              id="ref-field-select"
              value={activeField}
              onChange={(v) => onSelectField(v as EditableFieldKey)}
              options={fieldOptions}
            />
          </div>
        </div>
      </aside>

      {/* Large Expanded Preview Modal */}
      {expandedOpen && (
        <div
          onClick={() => setExpandedOpen(false)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 sm:p-6 cms-page-enter"
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="flex h-[95vh] w-[96vw] max-w-[1600px] flex-col overflow-hidden rounded-2xl bg-[#15171B] ring-1 ring-white/[0.1] shadow-2xl"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-3.5">
              <div className="flex items-center gap-3">
                <div className="flex items-center rounded-lg bg-[#0B0C0E] p-0.5 ring-1 ring-inset ring-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setTab("live")}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs transition-colors duration-150 ease-in ${
                      tab === "live"
                        ? "bg-[#1C1F24] text-[#F2F4F7] font-medium"
                        : "text-[#6B7280] hover:text-[#D1D5DB]"
                    }`}
                  >
                    <Eye className="h-3.5 w-3.5" />
                    <span>Live Preview</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setTab("map")}
                    className={`inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-xs transition-colors duration-150 ease-in ${
                      tab === "map"
                        ? "bg-[#1C1F24] text-[#F2F4F7] font-medium"
                        : "text-[#6B7280] hover:text-[#D1D5DB]"
                    }`}
                  >
                    <MapPin className="h-3.5 w-3.5" />
                    <span>Site Map</span>
                  </button>
                </div>

                <span className="hidden sm:inline text-[13px] text-[#9CA3AF]">
                  {values.title.trim() || "Untitled Project"}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center rounded-lg bg-[#0B0C0E] p-0.5 ring-1 ring-inset ring-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setViewport("desktop")}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition-colors duration-150 ease-in ${
                      viewport === "desktop"
                        ? "bg-[#1C1F24] text-[#F2F4F7]"
                        : "text-[#6B7280] hover:text-[#D1D5DB]"
                    }`}
                  >
                    <Monitor className="h-3.5 w-3.5" />
                    <span>Desktop</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewport("mobile")}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition-colors duration-150 ease-in ${
                      viewport === "mobile"
                        ? "bg-[#1C1F24] text-[#F2F4F7]"
                        : "text-[#6B7280] hover:text-[#D1D5DB]"
                    }`}
                  >
                    <Smartphone className="h-3.5 w-3.5" />
                    <span>Mobile</span>
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => setExpandedOpen(false)}
                  aria-label="Close expanded preview"
                  className="rounded-lg p-1.5 text-[#9CA3AF] transition-colors duration-150 ease-in hover:bg-white/[0.06] hover:text-[#F2F4F7]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto bg-[#0B0C0E] p-3 sm:p-5">
              {tab === "live" ? (
                <LiveProjectPreview
                  values={values}
                  activeField={activeField}
                  viewport={viewport}
                  expanded={true}
                />
              ) : (
                renderMapView(true)
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
