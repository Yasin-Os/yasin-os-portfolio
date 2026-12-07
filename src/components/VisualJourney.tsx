import { useEffect, useRef, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import Autoplay from "embla-carousel-autoplay";
import { Carousel, CarouselContent, CarouselItem, type CarouselApi } from "@/components/ui/carousel";
import { ResponsivePicture } from "@/components/ResponsivePicture";
import { GALLERY_QUERY_KEY, fetchGalleryImages } from "@/lib/gallery";
import { ImageIcon } from "lucide-react";

/**
 * Visual Journey — photo carousel rendered below the My Work title.
 * Admin manages photos from the admin panel (gallery_images table).
 */
export function VisualJourney() {
  const { data: images = [] } = useQuery({
    queryKey: GALLERY_QUERY_KEY,
    queryFn: fetchGalleryImages,
    staleTime: 5 * 60 * 1000, // 5 minutes
    retry: 1,
  });
  const [api, setApi] = useState<CarouselApi>();
  const [selected, setSelected] = useState(0);
  const autoplay = useRef(Autoplay({ delay: 3500, stopOnInteraction: false, stopOnMouseEnter: true }));

  useEffect(() => {
    if (!api) return;
    setSelected(api.selectedScrollSnap());
    const onSelect = () => setSelected(api.selectedScrollSnap());
    api.on("select", onSelect);
    return () => {
      api.off("select", onSelect);
    };
  }, [api]);

  if (images.length === 0) {
    return (
      <div className="rounded-3xl border border-dashed border-foreground/15 p-6 text-center text-sm text-muted-foreground">
        <ImageIcon className="mx-auto mb-2 opacity-60" size={22} />
        Add photos from the admin panel to fill your Visual Journey.
      </div>
    );
  }

  return (
    <div>
      <Carousel
        setApi={setApi}
        opts={{ align: "center", loop: true }}
        plugins={[autoplay.current]}
        className="w-full max-w-md mx-auto"
      >
        <CarouselContent>
          {images.map((img) => (
            <CarouselItem key={img.id}>
              <figure className="relative aspect-[4/5] rounded-3xl overflow-hidden glass shadow-[var(--shadow-glow)]">
                <ResponsivePicture
                  src={img.image_url}
                  slot="gallery"
                  alt={img.caption || "Visual journey photo"}
                  loading="lazy"
                  fetchPriority="auto"
                  decoding="async"
                  className="absolute inset-0 w-full h-full object-cover transition-transform duration-700 hover:scale-[1.03]"
                />
                {img.caption && (
                  <figcaption className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 via-black/30 to-transparent text-white text-sm p-4">
                    {img.caption}
                  </figcaption>
                )}
              </figure>
            </CarouselItem>
          ))}
        </CarouselContent>
      </Carousel>

      <div className="mt-4 flex justify-center gap-1.5">
        {images.map((img, i) => (
          <button
            key={img.id}
            onClick={() => api?.scrollTo(i)}
            aria-label={`Photo ${i + 1}`}
            className={`h-1.5 rounded-full transition-all ${
              selected === i ? "w-6 bg-primary" : "w-1.5 bg-primary/30 hover:bg-primary/50"
            }`}
          />
        ))}
      </div>
    </div>
  );
}
