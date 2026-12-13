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
  video?: string | null;
};

export type CMSCategory = {
  title: string;
  projects: CMSProject[];
};

export type CMSProjectsData = Record<string, CMSCategory>;

async function loadProjectsData() {
  try {
    const response = await fetch("/api/projects", { cache: "no-store" });
    if (!response.ok) throw new Error("Project feed unavailable");
    const data = await response.json();
    return data.categories && typeof data.categories === "object"
      ? (data.categories as CMSProjectsData)
      : null;
  } catch {
    return null;
  }
}

export function useProjectsData() {
  const [projectsData, setProjectsData] = useState<CMSProjectsData>(
    fallbackProjects as unknown as CMSProjectsData,
  );
  const [isLoaded, setIsLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    loadProjectsData().then((data) => {
      if (!active) return;
      if (data) {
        setProjectsData(data);
      }
      setIsLoaded(true);
    });
    return () => { active = false; };
  }, []);

  return { projectsData, isLoaded };
}
