import flagshipAppsJson from "@/data/flagship-apps.json";

export type FlagshipApp = {
  slug: string;
  name: string;
  tagline: string;
  problemSolution: string;
  stack: string[];
  screenshot: {
    src: string | null;
    alt: string;
    placeholderLabel: string;
  };
  link: {
    href: string | null;
    label: string;
    isPlaceholder: boolean;
  };
  repoUrl?: string;
};

/** Static, repo-backed list of flagship apps — renders even when Supabase sleeps. */
export const FLAGSHIP_APPS: readonly FlagshipApp[] = flagshipAppsJson as FlagshipApp[];
