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
    alternateName: ["ইয়াসিন", "ইয়াসিন আদনান", "Adnan Yasin", "Yasin Bro"],
    url: "https://yasin.bro.bd/",
    jobTitle: "Android App & Web Developer",
    knowsAbout: ["Android app development", "Web development", "Portfolio", "Video editing", "Graphics design", "PixelLab", "Islamic design"],
    description,
    ...(input?.image ? { image: input.image } : {}),
    address: {
      "@type": "PostalAddress",
      addressCountry: "BD",
    },
    sameAs: [
      "https://github.com/Yasin-Os",
      "https://www.facebook.com/100018025429656",
      "https://ইয়াসিন.পাতা.বাংলা/",
      "https://my-compressor.asf.run/",
    ],
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": "https://yasin.bro.bd/",
    },
  };
}
