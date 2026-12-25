"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { Monitor, Smartphone, X, Maximize2, Eye } from "lucide-react";
import type { EditableFieldKey, SpecRow } from "./types";
import { getPublicProjectUrl, normalizeVideoUrl, serializeDescription } from "./types";
import {
  ProjectDetailViewDesktop,
  ProjectDetailViewMobile,
  RGB_SIGNATURES,
  type ProjectViewItem,
} from "@/app/components/ProjectDetailView";

type ViewportMode = "desktop" | "mobile";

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

function ScaledPreviewCanvas({
  values,
  activeField,
  onSelectField,
  viewport,
  expanded,
}: {
  values: PreviewValues;
  activeField: EditableFieldKey;
  onSelectField: (field: EditableFieldKey) => void;
  viewport: ViewportMode;
  expanded: boolean;
}) {
  const outerRef = useRef<HTMLDivElement>(null);
  const innerRef = useRef<HTMLDivElement>(null);
  const [containerWidth, setContainerWidth] = useState(viewport === "desktop" ? 496 : 390);
  const [contentHeight, setContentHeight] = useState(viewport === "desktop" ? 900 : 844);

  const designWidth = viewport === "desktop" ? 1280 : 390;

  useEffect(() => {
    const outer = outerRef.current;
    if (!outer) return;

    const updateSize = () => {
      const w = outer.clientWidth;
      if (w > 0) setContainerWidth(w);
    };
    updateSize();

    const ro = new ResizeObserver(updateSize);
    ro.observe(outer);
    return () => ro.disconnect();
  }, [viewport, expanded]);

  useEffect(() => {
    const inner = innerRef.current;
    if (!inner) return;

    const updateHeight = () => {
      const h = inner.scrollHeight;
      if (h > 0) setContentHeight(h);
    };
    updateHeight();

    const ro = new ResizeObserver(updateHeight);
    ro.observe(inner);
    return () => ro.disconnect();
  }, [values, viewport, expanded]);

  const scale = useMemo(() => {
    if (viewport === "mobile") {
      return Math.min(1, containerWidth / designWidth);
    }
    return Math.min(1, containerWidth / designWidth);
  }, [containerWidth, designWidth, viewport]);

  const projectItem: ProjectViewItem = useMemo(() => {
    const normalizedVideo = normalizeVideoUrl(values.video);
    const description = serializeDescription(values.overview, values.specs);
    const cover = values.cover || values.images[0] || "";
    const images =
      values.images.length > 0 ? values.images : cover ? [cover] : [];
    return {
      title: values.title,
      subtitle: values.subtitle,
      dir: values.dir || values.title,
      cover,
      images,
      description,
      video: normalizedVideo || undefined,
    };
  }, [values]);

  const accent =
    RGB_SIGNATURES[Math.max(0, (values.sort_order - 1) % RGB_SIGNATURES.length)];
  const chapterNumber = String(Math.max(1, values.sort_order || 1)).padStart(2, "0");
  const publicUrl = getPublicProjectUrl(
    values.category_slug,
    values.dir || values.title
  );

  const scaledWidth = designWidth * scale;
  const scaledHeight = contentHeight * scale;

  return (
    <div
      className={`overflow-hidden rounded-lg bg-[#050507] ring-1 ring-white/[0.08] ${
        expanded ? "max-h-[82vh]" : "max-h-[560px]"
      } flex flex-col`}
    >
      {/* Simulated Browser / Status Bar */}
      <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/[0.07] bg-[#09090B] px-3 py-2 text-[11px] text-[#A1A1AA]">
        <button
          type="button"
          onClick={() => onSelectField("category_slug")}
          className="truncate font-medium text-[#E4E4E7] hover:text-white transition-colors"
        >
          {values.categoryTitle || "Category"} · #{values.sort_order}
        </button>
        <button
          type="button"
          onClick={() => onSelectField(values.published ? "dir" : "published")}
          className="flex items-center gap-1.5 truncate text-[#71717A] hover:text-[#D4D4D8] transition-colors"
        >
          <span
            className={`h-1.5 w-1.5 shrink-0 rounded-full ${
              values.published ? "bg-emerald-400" : "bg-amber-400"
            }`}
          />
          <span className="truncate">{publicUrl}</span>
        </button>
      </div>

      {/* Scrollable Scaled Viewport */}
      <div
        ref={outerRef}
        className="flex-1 overflow-y-auto overflow-x-hidden bg-[#050507]"
      >
        <div
          className="mx-auto relative"
          style={{
            width: `${scaledWidth}px`,
            height: `${scaledHeight}px`,
          }}
        >
          <div
            ref={innerRef}
            style={{
              width: `${designWidth}px`,
              transform: `scale(${scale})`,
              transformOrigin: "top left",
            }}
          >
            {viewport === "desktop" ? (
              <ProjectDetailViewDesktop
                project={projectItem}
                categoryTitle={values.categoryTitle || "Discipline"}
                categorySlug={values.category_slug}
                selectedProjectSlug={values.dir || values.title}
                chapterNumber={chapterNumber}
                accentSoft={accent.soft}
                mode="preview"
                activeField={activeField}
                onSelectField={onSelectField}
              />
            ) : (
              <ProjectDetailViewMobile
                project={projectItem}
                categoryTitle={values.categoryTitle || "Discipline"}
                categorySlug={values.category_slug}
                selectedProjectSlug={values.dir || values.title}
                chapterNumber={chapterNumber}
                accentSoft={accent.mobileSoft}
                mode="preview"
                activeField={activeField}
                onSelectField={onSelectField}
              />
            )}
          </div>
        </div>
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
  const [expandedOpen, setExpandedOpen] = useState(false);

  return (
    <>
      <aside className="overflow-hidden rounded-[10px] bg-[#121215] ring-1 ring-inset ring-white/[0.07] ring-1 ring-white/[0.07]">
        {/* Header */}
        <div className="flex items-center justify-between gap-2 border-b border-white/[0.07] px-3.5 py-2.5">
          <div className="flex items-center gap-2 min-w-0">
            <Eye className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
            <span className="truncate text-[13px] font-medium text-[#E4E4E7]">
              Live Preview
            </span>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <div className="flex items-center rounded-lg bg-[#09090B] p-0.5 ring-1 ring-inset ring-white/[0.08]">
              <button
                type="button"
                onClick={() => setViewport("desktop")}
                title="Desktop preview"
                aria-label="Desktop preview"
                className={`rounded-md p-1 transition-colors duration-150 ease-in ${
                  viewport === "desktop"
                    ? "bg-[#18181B] text-[#FAFAFA]"
                    : "text-[#71717A] hover:text-[#D4D4D8]"
                }`}
              >
                <Monitor className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={() => setViewport("mobile")}
                title="Mobile preview"
                aria-label="Mobile preview"
                className={`rounded-md p-1 transition-colors duration-150 ease-in ${
                  viewport === "mobile"
                    ? "bg-[#18181B] text-[#FAFAFA]"
                    : "text-[#71717A] hover:text-[#D4D4D8]"
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" />
              </button>
            </div>

            <button
              type="button"
              onClick={() => setExpandedOpen(true)}
              title="Expand live preview"
              aria-label="Expand live preview"
              className="rounded-md p-1.5 text-[#A1A1AA] transition-colors duration-150 ease-in hover:bg-white/[0.06] hover:text-[#FAFAFA]"
            >
              <Maximize2 className="h-4 w-4" />
            </button>

            {onClose && (
              <button
                type="button"
                onClick={onClose}
                aria-label="Close preview"
                className="rounded-md p-1.5 text-[#71717A] transition-colors duration-150 ease-in hover:bg-white/[0.06] hover:text-[#FAFAFA]"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>
        </div>

        {/* True 1:1 Scaled Website Preview */}
        <div className="bg-[#09090B] p-3">
          <ScaledPreviewCanvas
            values={values}
            activeField={activeField}
            onSelectField={onSelectField}
            viewport={viewport}
            expanded={false}
          />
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
            className="flex h-[95vh] w-[96vw] max-w-[1600px] flex-col overflow-hidden rounded-2xl bg-[#121215] ring-1 ring-white/[0.1] shadow-2xl"
          >
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.07] px-5 py-3.5">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2 text-sm font-medium text-[#D4D4D8]">
                  <Eye className="h-4 w-4 text-emerald-400" />
                  <span>Live Website Preview</span>
                </div>

                <span className="hidden sm:inline text-[13px] text-[#A1A1AA]">
                  {values.title.trim() || "Untitled Project"}
                </span>
              </div>

              <div className="flex items-center gap-2">
                <div className="flex items-center rounded-lg bg-[#09090B] p-0.5 ring-1 ring-inset ring-white/[0.08]">
                  <button
                    type="button"
                    onClick={() => setViewport("desktop")}
                    className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs transition-colors duration-150 ease-in ${
                      viewport === "desktop"
                        ? "bg-[#18181B] text-[#FAFAFA]"
                        : "text-[#71717A] hover:text-[#D4D4D8]"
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
                        ? "bg-[#18181B] text-[#FAFAFA]"
                        : "text-[#71717A] hover:text-[#D4D4D8]"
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
                  className="rounded-lg p-1.5 text-[#A1A1AA] transition-colors duration-150 ease-in hover:bg-white/[0.06] hover:text-[#FAFAFA]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1 overflow-y-auto bg-[#09090B] p-3 sm:p-5">
              <ScaledPreviewCanvas
                values={values}
                activeField={activeField}
                onSelectField={(field) => {
                  onSelectField(field);
                  setExpandedOpen(false);
                }}
                viewport={viewport}
                expanded={true}
              />
            </div>
          </div>
        </div>
      )}
    </>
  );
}
