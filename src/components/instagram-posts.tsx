"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Slider } from "@/components/ui/slider";

import { ImageCarousel } from "./image-carousel";

interface MediaItem {
  type: "image" | "video";
  url: string;
  thumbnail?: string;
}

interface InstagramPost {
  id: string;
  shortCode: string;
  url: string;
  caption: string;
  timestamp: number;
  likesCount: number;
  commentsCount: number;
  displayUrl: string;
  images?: string[]; // Array of all image URLs for carousel
  videos?: string[]; // Array of all video URLs for carousel
  originalVideoUrls?: string[]; // Original video URLs as fallback
  media?: MediaItem[]; // Array of all media items (images + videos) in order
  type: string;
}

export function InstagramPosts() {
  const [username, setUsername] = useState("");
  const [posts, setPosts] = useState<InstagramPost[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [resultLimit, setResultLimit] = useState([5]); // Default to 5 posts

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim()) {
      setError("Please enter an Instagram username");
      return;
    }

    setLoading(true);
    setError(null);
    setPosts([]);

    try {
      const response = await fetch("/api/instagram", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ 
          username: username.trim(),
          limit: resultLimit[0]
        }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Failed to fetch posts");
      }

      // Log to verify proxied URLs are being used
      if (data.posts && data.posts.length > 0) {
        console.log("Sample post displayUrl:", data.posts[0].displayUrl);
      }

      setPosts(data.posts || []);
      console.log("data.posts");
      console.log(data.posts);
      if (data.posts?.length === 0) {
        setError(data.message || "No posts found for this username");
      }
    } catch (err: any) {
      setError(err.message || "An error occurred while fetching posts");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto p-6 space-y-6">
      <div className="space-y-2">
        <h2 className="text-2xl font-bold">Instagram Scraper</h2>
        <p className="text-muted-foreground">
          Enter a public Instagram username to fetch their posts
        </p>
      </div>

      <div className="space-y-4 p-4 border rounded-lg bg-muted/50">
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <label htmlFor="limit-slider" className="text-sm font-medium">
              Number of Posts: {resultLimit[0]}
            </label>
            <span className="text-xs text-muted-foreground">Max: 50</span>
          </div>
          <Slider
            id="limit-slider"
            min={1}
            max={50}
            step={1}
            value={resultLimit}
            onValueChange={setResultLimit}
            disabled={loading}
            className="w-full"
          />
        </div>
      </div>

      <form onSubmit={handleSubmit} className="flex gap-2">
        <Input
          type="text"
          placeholder="Enter Instagram username (e.g., instagram)"
          value={username}
          onChange={(e) => setUsername(e.target.value)}
          disabled={loading}
          className="flex-1"
        />
        <Button type="submit" disabled={loading}>
          {loading ? "Fetching..." : "Fetch Posts"}
        </Button>
      </form>

      {error && (
        <div className="p-4 rounded-md bg-destructive/10 border border-destructive/20 text-destructive">
          {error}
        </div>
      )}

      {posts.length > 0 && (
        <div className="space-y-4">
          <h3 className="text-xl font-semibold">Posts ({posts.length})</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {posts.map((post) => (
              <div
                key={post.id}
                className="border rounded-lg overflow-hidden shadow-sm hover:shadow-md transition-shadow"
              >
                {(post.media && post.media.length > 0) || (post.images && post.images.length > 0) || post.videos || post.displayUrl ? (
                  <ImageCarousel
                    media={post.media}
                    images={post.images}
                    videos={post.videos}
                    originalVideoUrls={post.originalVideoUrls}
                    alt={post.caption || "Instagram post"}
                  />
                ) : null}
                <div className="p-4 space-y-2">
                  <div className="flex items-center justify-between text-sm text-muted-foreground">
                    <span>❤️ {post.likesCount.toLocaleString()}</span>
                    <span>💬 {post.commentsCount.toLocaleString()}</span>
                  </div>
                  {post.caption && (
                    <p className="text-sm line-clamp-2">{post.caption}</p>
                  )}
                  <a
                    href={post.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-xs text-primary hover:underline"
                  >
                    View on Instagram →
                  </a>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}


