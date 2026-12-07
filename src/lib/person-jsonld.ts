export type PersonJsonLdInput = {
  name?: string;
  description?: string;
  image?: string | null;
};

/**
 * Build Schema.org Person JSON-LD for https://yasin.bro.bd/.
 * Cross-links to the GitHub profile and the MyCloud landing page on ইয়াসিন.পাতা.বাংলা.
 */
export function buildPersonJsonLd(input?: PersonJsonLdInput): Record<string, unknown> {
  const name = input?.name?.trim() || "Yasin Adnan";
  const description =
    input?.description?.trim() ||
    "Yasin Adnan — Bangladesh-based Android & web developer. Video editing, graphics design, PixelLab posters, AI video & Islamic design.";

  return {
    "@context": "https://schema.org",
    "@type": "Person",
    name,
    url: "https://yasin.bro.bd/",
    jobTitle: "Android App & Web Developer",
    description,
    ...(input?.image ? { image: input.image } : {}),
    address: {
      "@type": "PostalAddress",
      addressCountry: "BD",
    },
    sameAs: [
      "https://github.com/Yasin-Os",
      "https://ইয়াসিন.পাতা.বাংলা/",
    ],
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": "https://yasin.bro.bd/",
    },
  };
}
