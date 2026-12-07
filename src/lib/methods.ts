import { loadMethodsFromMap, type MethodEntry } from "@/lib/methods-parser";

const methodModules = import.meta.glob("../content/methods/*.mdx", {
  query: "?raw",
  import: "default",
  eager: true,
}) as Record<string, string>;

const cachedMethods: MethodEntry[] = loadMethodsFromMap(methodModules);

/** Returns all published repo MDX methods, sorted newest first. */
export function getMethods(): MethodEntry[] {
  return cachedMethods;
}

export type { MethodEntry };
