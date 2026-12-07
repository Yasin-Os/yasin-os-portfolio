import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ResponsivePicture } from "@/components/ResponsivePicture";
import { GALLERY_QUERY_KEY, fetchGalleryImages } from "@/lib/gallery";

/** Auto-rotating image gallery — fades between images every 3s. */
export function GallerySlider() {
  const { data: images = [] } = useQuery({
    queryKey: GALLERY_QUERY_KEY,
    queryFn: fetchGalleryImages,
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: 1,
  });
  const [idx, setIdx] = useState(0);

  useEffect(() => {
    if (images.length <= 1) return;
    const t = setInterval(() => setIdx((i) => (i + 1) % images.length), 3000);
    return () => clearInterval(t);
  }, [images.length]);

  if (!images.length) {
    return null;
  }

  return (
    <div className="relative aspect-[16/10] rounded-3xl overflow-hidden glass">
      {images.map((img, i) => (
        <ResponsivePicture
          key={img.id}
          src={img.image_url}
          slot="gallery-wide"
          alt={img.caption || `Gallery image ${i + 1}`}
          loading={i === 0 ? "eager" : "lazy"}
          decoding="async"
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-1000 ease-in-out ${
            i === idx ? "opacity-100" : "opacity-0"
          }`}
        />
      ))}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex gap-1.5">
        {images.map((_, i) => (
          <button
            key={i}
            onClick={() => setIdx(i)}
            aria-label={`Show image ${i + 1}`}
            className={`h-1.5 rounded-full transition-all ${
              i === idx ? "w-6 bg-white" : "w-1.5 bg-white/50"
            }`}
          />
        ))}
      </div>
    </div>
  );
}
