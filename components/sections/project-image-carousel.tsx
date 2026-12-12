"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import type { ProjectImage } from "@/data/site";

type ProjectImageCarouselProps = {
  images: ProjectImage[];
};

export function ProjectImageCarousel({ images }: ProjectImageCarouselProps) {
  const [activeIndex, setActiveIndex] = useState(0);
  const pointerStartX = useRef<number | null>(null);
  const activeImage = images[activeIndex];

  const showPrevious = () => {
    setActiveIndex((current) => (current === 0 ? images.length - 1 : current - 1));
  };

  const showNext = () => {
    setActiveIndex((current) => (current === images.length - 1 ? 0 : current + 1));
  };

  const handlePointerUp = (clientX: number) => {
    if (pointerStartX.current === null) return;

    const distance = clientX - pointerStartX.current;
    pointerStartX.current = null;

    if (Math.abs(distance) < 50) return;
    if (distance > 0) showPrevious();
    else showNext();
  };

  if (!images.length) return null;

  return (
    <div
      className="mt-8"
      role="region"
      aria-roledescription="carousel"
      aria-label="Kickytime 프로젝트 이미지"
      tabIndex={0}
      onKeyDown={(event) => {
        if (event.key === "ArrowLeft") showPrevious();
        if (event.key === "ArrowRight") showNext();
      }}
    >
      <figure>
        <div
          className="relative aspect-[16/9] overflow-hidden rounded-lg border border-border bg-white p-4 dark:bg-background"
          onPointerDown={(event) => {
            pointerStartX.current = event.clientX;
          }}
          onPointerUp={(event) => handlePointerUp(event.clientX)}
          onPointerCancel={() => {
            pointerStartX.current = null;
          }}
        >
          {activeImage.placeholder || !activeImage.src ? (
            <div className="flex h-full w-full items-center justify-center rounded-md border border-dashed border-border bg-muted/30 text-sm font-medium text-muted-foreground">
              이미지 첨부 예정
            </div>
          ) : (
            <Image
              src={activeImage.src}
              alt={activeImage.alt}
              fill
              sizes="(max-width: 1024px) 100vw, 720px"
              className="object-contain p-4"
            />
          )}

          <button
            type="button"
            onClick={showPrevious}
            aria-label="이전 이미지"
            className="absolute left-3 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background/90 text-foreground shadow-sm backdrop-blur transition-colors hover:bg-muted"
          >
            <ChevronLeft className="h-5 w-5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={showNext}
            aria-label="다음 이미지"
            className="absolute right-3 top-1/2 inline-flex h-9 w-9 -translate-y-1/2 items-center justify-center rounded-full border border-border bg-background/90 text-foreground shadow-sm backdrop-blur transition-colors hover:bg-muted"
          >
            <ChevronRight className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
          <figcaption className="text-xs leading-5 text-muted-foreground">
            {activeImage.caption}
          </figcaption>
          <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
            {activeIndex + 1} / {images.length}
          </span>
        </div>
      </figure>

      <div className="mt-3 flex items-center justify-center gap-2" aria-label="이미지 선택">
        {images.map((image, index) => (
          <button
            key={`${image.caption}-${image.alt}`}
            type="button"
            onClick={() => setActiveIndex(index)}
            aria-label={`${index + 1}번 이미지 보기`}
            aria-current={index === activeIndex ? "true" : undefined}
            className={`h-1.5 rounded-full transition-all ${
              index === activeIndex ? "w-6 bg-foreground" : "w-1.5 bg-border hover:bg-muted-foreground"
            }`}
          />
        ))}
      </div>
    </div>
  );
}
