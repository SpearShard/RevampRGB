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

let cachedProjectsData: CMSProjectsData | null = null;
let projectsRequest: Promise<CMSProjectsData | null> | null = null;

function loadProjectsData() {
  if (!projectsRequest) {
    projectsRequest = fetch("/api/projects", { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) throw new Error("Project feed unavailable");
        const data = await response.json();
        return data.categories && typeof data.categories === "object"
          ? (data.categories as CMSProjectsData)
          : null;
      })
      .catch(() => null);
  }
  return projectsRequest;
}

export function useProjectsData() {
  const [projectsData, setProjectsData] = useState<CMSProjectsData>(
    cachedProjectsData || (fallbackProjects as unknown as CMSProjectsData),
  );
  const [isLoaded, setIsLoaded] = useState(!!cachedProjectsData);

  useEffect(() => {
    let active = true;
    if (cachedProjectsData) {
      setProjectsData(cachedProjectsData);
      setIsLoaded(true);
      return () => { active = false; };
    }

    loadProjectsData().then((data) => {
      if (!active) return;
      if (data) {
        cachedProjectsData = data;
        setProjectsData(data);
      }
      setIsLoaded(true);
    });
    return () => { active = false; };
  }, []);

  return { projectsData, isLoaded };
}
