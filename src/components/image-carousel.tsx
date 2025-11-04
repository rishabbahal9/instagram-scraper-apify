"use client";

import { useState, useEffect, useRef } from "react";
import { ChevronLeft, ChevronRight, Play } from "lucide-react";
import { Button } from "@/components/ui/button";

interface MediaItem {
  type: "image" | "video";
  url: string;
  thumbnail?: string;
}

interface ImageCarouselProps {
  images?: string[];
  videos?: string[];
  media?: MediaItem[];
  originalVideoUrls?: string[]; // Fallback original URLs
  alt?: string;
}

export function ImageCarousel({ images, videos, media, originalVideoUrls, alt = "Media" }: ImageCarouselProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [touchStart, setTouchStart] = useState(0);
  const [touchEnd, setTouchEnd] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [videoError, setVideoError] = useState(false);
  const [useOriginalUrl, setUseOriginalUrl] = useState(false);
  const [videoLoaded, setVideoLoaded] = useState(false); // Track if video has been loaded
  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  // Build media items array from props
  const buildMediaItems = (): MediaItem[] => {
    if (media && media.length > 0) {
      return media;
    }
    
    const items: MediaItem[] = [];
    if (images) {
      images.forEach(url => items.push({ type: "image", url }));
    }
    if (videos) {
      videos.forEach(url => items.push({ type: "video", url }));
    }
    return items;
  };

  const mediaItems = buildMediaItems();

  if (mediaItems.length === 0) {
    return null;
  }

  const currentMedia = mediaItems[currentIndex];
  const totalItems = mediaItems.length;

  const goToPrevious = () => {
    setCurrentIndex((prev) => (prev === 0 ? totalItems - 1 : prev - 1));
    setIsPlaying(false);
  };

  const goToNext = () => {
    setCurrentIndex((prev) => (prev === totalItems - 1 ? 0 : prev + 1));
    setIsPlaying(false);
  };

  const goToSlide = (index: number) => {
    setCurrentIndex(index);
    setIsPlaying(false);
  };

  const togglePlay = () => {
    if (currentMedia.type === "video" && videoRef.current) {
      // If video hasn't been loaded yet, load it first
      if (!videoLoaded) {
        const videoUrl = getVideoUrl();
        videoRef.current.src = videoUrl;
        videoRef.current.load();
        setVideoLoaded(true);
      }
      
      if (isPlaying) {
        videoRef.current.pause();
      } else {
        videoRef.current.play().catch((err) => {
          console.error("Error playing video:", err);
        });
      }
    }
  };

  // Reset play state when media changes
  useEffect(() => {
    setIsPlaying(false);
    setVideoError(false);
    setUseOriginalUrl(false);
    setVideoLoaded(false);
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.currentTime = 0;
      videoRef.current.src = ""; // Clear video source
    }
  }, [currentIndex, currentMedia.type]);
  
  // Get the video URL to use (proxied or original fallback)
  const getVideoUrl = (): string => {
    if (currentMedia.type !== "video") return currentMedia.url;
    
    // If proxy failed and we have original URL, try using it
    if (videoError && useOriginalUrl && originalVideoUrls && originalVideoUrls.length > 0) {
      const originalIndex = videos?.findIndex(v => v === currentMedia.url) ?? -1;
      if (originalIndex >= 0 && originalIndex < originalVideoUrls.length) {
        return originalVideoUrls[originalIndex];
      }
    }
    
    return currentMedia.url;
  };

  // Handle touch events for swipe
  const handleTouchStart = (e: React.TouchEvent) => {
    setTouchStart(e.targetTouches[0].clientX);
  };

  const handleTouchMove = (e: React.TouchEvent) => {
    setTouchEnd(e.targetTouches[0].clientX);
  };

  const handleTouchEnd = () => {
    if (!touchStart || !touchEnd) return;
    
    const distance = touchStart - touchEnd;
    const isLeftSwipe = distance > 50;
    const isRightSwipe = distance < -50;

    if (isLeftSwipe) {
      goToNext();
    }
    if (isRightSwipe) {
      goToPrevious();
    }
  };

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (containerRef.current && document.activeElement === containerRef.current) {
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          goToPrevious();
        } else if (e.key === "ArrowRight") {
          e.preventDefault();
          goToNext();
        }
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // If only one media item, show it without carousel controls
  if (totalItems === 1) {
    if (currentMedia.type === "video") {
      const thumbnailUrl = currentMedia.thumbnail || "";
      return (
        <div className="aspect-square bg-muted relative overflow-hidden">
          {/* Show thumbnail until video is loaded and playing */}
          {(!videoLoaded || !isPlaying) && thumbnailUrl && (
            <img
              src={thumbnailUrl}
              alt={alt}
              className="w-full h-full object-cover"
              onError={(e) => {
                const target = e.target as HTMLImageElement;
                target.style.display = "none";
              }}
            />
          )}
          {/* Video element - hidden until loaded */}
          <video
            ref={videoRef}
            className={`w-full h-full object-cover ${!videoLoaded || !isPlaying ? "hidden" : ""}`}
            controls
            playsInline
            preload="none"
            onError={(e) => {
              const target = e.target as HTMLVideoElement;
              console.error("Video load error:", target.error?.code, target.error?.message);
              
              // Try fallback to original URL if proxy failed
              if (!useOriginalUrl && originalVideoUrls && originalVideoUrls.length > 0) {
                console.log("Trying original video URL as fallback");
                setUseOriginalUrl(true);
                setVideoError(true);
                if (videoRef.current) {
                  videoRef.current.src = originalVideoUrls[0];
                  videoRef.current.load();
                }
                return;
              }
              
              setVideoError(true);
            }}
            onPlay={() => setIsPlaying(true)}
            onPause={() => setIsPlaying(false)}
            onLoadedData={() => {
              // Video loaded successfully, show it
              setVideoLoaded(true);
            }}
          />
          {/* Play button overlay */}
          {!isPlaying && (
            <button
              onClick={togglePlay}
              className="absolute inset-0 flex items-center justify-center bg-black/20 hover:bg-black/30 transition-colors z-10"
              aria-label="Play video"
            >
              <div className="bg-black/50 rounded-full p-4">
                <Play className="h-12 w-12 text-white fill-white" />
              </div>
            </button>
          )}
          {/* Video indicator */}
          <div className="absolute top-2 left-2 bg-black/50 text-white text-xs px-2 py-1 rounded flex items-center gap-1 z-10">
            <Play className="h-3 w-3" />
            Video
          </div>
        </div>
      );
    } else {
      return (
        <div className="aspect-square bg-muted relative overflow-hidden">
          <img
            src={currentMedia.url}
            alt={alt}
            className="w-full h-full object-cover"
            onError={(e) => {
              const target = e.target as HTMLImageElement;
              target.style.display = "none";
            }}
          />
        </div>
      );
    }
  }

  return (
    <div 
      ref={containerRef}
      className="aspect-square bg-muted relative overflow-hidden group"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      tabIndex={0}
      role="region"
      aria-label="Image carousel"
    >
      {/* Main Media */}
      <div className="relative w-full h-full">
        {currentMedia.type === "video" ? (
          <>
            {/* Show thumbnail until video is loaded and playing */}
            {(!videoLoaded || !isPlaying) && currentMedia.thumbnail && (
              <img
                src={currentMedia.thumbnail}
                alt={`${alt} thumbnail`}
                className="w-full h-full object-cover"
                onError={(e) => {
                  const target = e.target as HTMLImageElement;
                  target.style.display = "none";
                }}
              />
            )}
            {/* Video element - hidden until loaded */}
            <video
              ref={videoRef}
              className={`w-full h-full object-cover ${!videoLoaded || !isPlaying ? "hidden" : ""}`}
              playsInline
              loop
              preload="none"
              onError={(e) => {
                const target = e.target as HTMLVideoElement;
                console.error("Video load error:", target.error?.code, target.error?.message);
                setIsPlaying(false);
                
                // Try fallback to original URL if proxy failed
                if (!useOriginalUrl && originalVideoUrls && originalVideoUrls.length > 0) {
                  const originalIndex = videos?.findIndex(v => v === currentMedia.url) ?? -1;
                  if (originalIndex >= 0 && originalIndex < originalVideoUrls.length) {
                    console.log("Trying original video URL as fallback");
                    setUseOriginalUrl(true);
                    setVideoError(true);
                    // Update video source
                    if (videoRef.current) {
                      videoRef.current.src = originalVideoUrls[originalIndex];
                      videoRef.current.load();
                    }
                    return;
                  }
                }
                
                setVideoError(true);
              }}
              onPlay={() => setIsPlaying(true)}
              onPause={() => setIsPlaying(false)}
              onLoadedData={() => {
                // Video loaded successfully, show it
                setVideoLoaded(true);
              }}
            />
            {!isPlaying && (
              <button
                onClick={togglePlay}
                className="absolute inset-0 flex items-center justify-center bg-black/20 hover:bg-black/30 transition-colors z-10"
                aria-label="Play video"
              >
                <div className="bg-black/50 rounded-full p-4">
                  <Play className="h-8 w-8 text-white fill-white" />
                </div>
              </button>
            )}
          </>
        ) : (
          <img
            src={currentMedia.url}
            alt={`${alt} ${currentIndex + 1} of ${totalItems}`}
            className="w-full h-full object-cover transition-opacity duration-300"
            onError={(e) => {
              const target = e.target as HTMLImageElement;
              target.style.display = "none";
            }}
          />
        )}

        {/* Navigation Arrows */}
        <Button
          variant="ghost"
          size="icon"
          className="absolute left-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-black/50 hover:bg-black/70 text-white"
          onClick={goToPrevious}
          aria-label="Previous image"
        >
          <ChevronLeft className="h-4 w-4" />
        </Button>

        <Button
          variant="ghost"
          size="icon"
          className="absolute right-2 top-1/2 -translate-y-1/2 opacity-0 group-hover:opacity-100 transition-opacity bg-black/50 hover:bg-black/70 text-white"
          onClick={goToNext}
          aria-label="Next image"
        >
          <ChevronRight className="h-4 w-4" />
        </Button>

        {/* Media Counter */}
        <div className="absolute top-2 right-2 bg-black/50 text-white text-xs px-2 py-1 rounded">
          {currentIndex + 1} / {totalItems}
        </div>

        {/* Type Indicator */}
        {currentMedia.type === "video" && (
          <div className="absolute top-2 left-2 bg-black/50 text-white text-xs px-2 py-1 rounded flex items-center gap-1">
            <Play className="h-3 w-3" />
            Video
          </div>
        )}

        {/* Dots Indicator */}
        <div className="absolute bottom-2 left-1/2 -translate-x-1/2 flex gap-1">
          {mediaItems.map((item, index) => (
            <button
              key={index}
              onClick={() => goToSlide(index)}
              className={`h-1.5 rounded-full transition-all ${
                index === currentIndex
                  ? "w-6 bg-white"
                  : "w-1.5 bg-white/50 hover:bg-white/75"
              }`}
              aria-label={`Go to ${item.type} ${index + 1}`}
            />
          ))}
        </div>
      </div>
    </div>
  );
}

