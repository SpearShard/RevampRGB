"use client";

import { useEffect, useState } from "react";
import fallbackProjects from "@/app/data/projects.json";

export type CMSProject = {
  title: string;
  subtitle?: string;
  dir: string;
  cover: string;
  images?: string[];
  description?: string[];
  video?: string;
};

export type CMSCategory = {
  title: string;
  projects: CMSProject[];
};

export type CMSProjectsData = Record<string, CMSCategory>;

export function useProjectsData(): CMSProjectsData {
  const [projectsData, setProjectsData] = useState<CMSProjectsData>(
    fallbackProjects as CMSProjectsData,
  );

  useEffect(() => {
    let active = true;
    fetch("/api/projects", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Project feed unavailable");
        const data = await response.json();
        if (active && data.categories && typeof data.categories === "object") {
          setProjectsData(data.categories as CMSProjectsData);
        }
      })
      .catch(() => {
        // Keep the bundled catalogue available if the CMS is temporarily offline.
      });
    return () => {
      active = false;
    };
  }, []);

  return projectsData;
}
