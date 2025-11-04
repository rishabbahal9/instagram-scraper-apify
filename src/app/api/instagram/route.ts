import { NextRequest, NextResponse } from "next/server";
import { ApifyClient } from "apify-client";

const APIFY_TOKEN = process.env.APIFY_TOKEN;
const ACTOR_ID = "apify/instagram-scraper"; // Apify Instagram Scraper actor

export async function POST(request: NextRequest) {
  try {
    if (!APIFY_TOKEN) {
      return NextResponse.json(
        { error: "APIFY_TOKEN is not configured. Please set it in your environment variables." },
        { status: 500 }
      );
    }

    const { username, limit = 5 } = await request.json();

    if (!username || typeof username !== "string") {
      return NextResponse.json(
        { error: "Instagram username is required" },
        { status: 400 }
      );
    }

    // Validate and clamp limit between 1 and 50
    const resultsLimit = Math.min(Math.max(parseInt(limit) || 5, 1), 50);

    // Initialize the Apify client
    const client = new ApifyClient({
      token: process.env.APIFY_TOKEN,
    });

    // Clean the username (remove @ if present and trim)
    const cleanUsername = username.replace("@", "").trim();
    const profileUrl = `https://www.instagram.com/${cleanUsername}/`;

    const input = {
      directUrls: [profileUrl],
      resultsType: "posts",
      resultsLimit: resultsLimit, // Use the limit from request
      searchType: "hashtag",
      searchLimit: 1,
      addParentData: false
    };

    // Run the Actor and wait for it to finish
    const run = await client.actor("shu8hvrXbJbY3Eb9W").call(input);

    // Fetch Actor results from the run's dataset
    const { items } = await client.dataset(run.defaultDatasetId).listItems();

    if (!items || items.length === 0) {
      return NextResponse.json(
        {
          posts: [],
          success: true,
          message: "No posts found for this username. The profile might be private, empty, or the username might not exist."
        },
        { status: 200 }
      );
    }

    // Map the items to the format expected by the frontend
    const posts = items.map((item: any) => {
      // Handle timestamp - convert ISO string to number (milliseconds since epoch)
      let timestamp = Date.now();
      if (item.timestamp) {
        if (typeof item.timestamp === "string") {
          timestamp = new Date(item.timestamp).getTime();
        } else if (typeof item.timestamp === "number") {
          timestamp = item.timestamp;
        }
      }

      // Collect all media from the post (images and videos)
      let allImageUrls: string[] = [];
      let allVideoUrls: string[] = [];
      const videoThumbnails: Map<string, string> = new Map(); // Map video URL to thumbnail URL
      const mediaItems: Array<{ type: "image" | "video"; url: string; thumbnail?: string }> = [];

      // Check if this is a video/reel post
      const isVideo = item.type === "Video" || item.type === "Reel" || item.videoUrl || item.video || item.videoUrlHd || item.videoUrlSd;

      // Get thumbnail URL for videos (displayUrl is usually the thumbnail)
      const videoThumbnail = item.displayUrl || "";

      // Add video URL if it exists - try multiple possible fields
      let videoUrl = item.videoUrl || item.video || item.videoUrlHd || item.videoUrlSd;
      
      // Check for videoVersions array (multiple quality options)
      if (!videoUrl && item.videoVersions && Array.isArray(item.videoVersions) && item.videoVersions.length > 0) {
        // Prefer HD, then any available video
        videoUrl = item.videoVersions.find((v: any) => v.url)?.url || item.videoVersions[0]?.url;
      }
      
      if (videoUrl) {
        allVideoUrls.push(videoUrl);
        // Store thumbnail for this video
        if (videoThumbnail) {
          videoThumbnails.set(videoUrl, videoThumbnail);
        }
        mediaItems.push({ 
          type: "video", 
          url: videoUrl,
          thumbnail: videoThumbnail || undefined
        });
      }

      // Add displayUrl if it exists (thumbnail for videos, image for posts)
      if (item.displayUrl) {
        if (isVideo) {
          // For videos, displayUrl is the thumbnail - already stored above
          allImageUrls.push(item.displayUrl);
        } else {
          allImageUrls.push(item.displayUrl);
          mediaItems.push({ type: "image", url: item.displayUrl });
        }
      }

      // Add images from the images array
      if (item.images && Array.isArray(item.images)) {
        for (const imgUrl of item.images) {
          if (imgUrl && !allImageUrls.includes(imgUrl)) {
            allImageUrls.push(imgUrl);
            mediaItems.push({ type: "image", url: imgUrl });
          }
        }
      }

      // For Sidecar posts, add child post media
      if (item.childPosts && Array.isArray(item.childPosts)) {
        for (const childPost of item.childPosts) {
          let childVideoUrl = childPost.videoUrl || childPost.video || childPost.videoUrlHd || childPost.videoUrlSd;
          
          // Check videoVersions for child posts too
          if (!childVideoUrl && childPost.videoVersions && Array.isArray(childPost.videoVersions) && childPost.videoVersions.length > 0) {
            childVideoUrl = childPost.videoVersions.find((v: any) => v.url)?.url || childPost.videoVersions[0]?.url;
          }
          
          if (childVideoUrl && !allVideoUrls.includes(childVideoUrl)) {
            allVideoUrls.push(childVideoUrl);
            const childThumbnail = childPost.displayUrl || "";
            if (childThumbnail) {
              videoThumbnails.set(childVideoUrl, childThumbnail);
            }
            mediaItems.push({ 
              type: "video", 
              url: childVideoUrl,
              thumbnail: childThumbnail || undefined
            });
          }
          if (childPost.displayUrl && !allImageUrls.includes(childPost.displayUrl)) {
            allImageUrls.push(childPost.displayUrl);
            mediaItems.push({ type: "image", url: childPost.displayUrl });
          }
        }
      }

      // Get display URL - prefer displayUrl, fallback to first image/video
      let displayUrl = allImageUrls[0] || allVideoUrls[0] || "";

      // Proxy all media URLs through our API to avoid CORS issues
      // For videos, we'll use direct URLs since Instagram blocks proxy requests
      const proxyMediaUrl = (url: string, isVideo: boolean = false): string => {
        if (!url) return "";
        // For videos, return direct URL (Instagram blocks proxy, so we'll try direct access)
        // This may have CORS issues but some browsers might still load it
        if (isVideo) {
          return url; // Use direct URL for videos
        }
        // For images, use proxy
        if (url.includes("cdninstagram.com") || 
            url.includes("fbcdn.net") || 
            url.includes("instagram.com")) {
          return `/api/instagram-image?url=${encodeURIComponent(url)}`;
        }
        return url;
      };
      
      // For videos, also store the original URL as a fallback
      const getOriginalVideoUrl = (url: string): string => {
        if (!url) return "";
        if (url.includes("cdninstagram.com") || url.includes("fbcdn.net") || url.includes("instagram.com")) {
          return url; // Return original for fallback
        }
        return "";
      };

      const proxiedDisplayUrl = proxyMediaUrl(displayUrl, isVideo);
      const proxiedImageUrls = allImageUrls.map(url => proxyMediaUrl(url, false)).filter(url => url !== "");
      const proxiedVideoUrls = allVideoUrls.map(url => proxyMediaUrl(url, true)).filter(url => url !== "");
      
      // Create media items array with proxied URLs
      const proxiedMediaItems = mediaItems.map(item => {
        const proxiedUrl = proxyMediaUrl(item.url, item.type === "video");
        // For videos, also proxy the thumbnail if it exists
        let proxiedThumbnail = undefined;
        if (item.type === "video" && item.thumbnail) {
          proxiedThumbnail = proxyMediaUrl(item.thumbnail, false); // Thumbnail is an image
        }
        return {
          type: item.type,
          url: proxiedUrl,
          thumbnail: proxiedThumbnail
        };
      }).filter(item => item.url !== "");

      // Store original video URLs as fallback
      const originalVideoUrls = allVideoUrls.map(getOriginalVideoUrl).filter(url => url !== "");

      return {
        id: item.id || item.shortCode || Math.random().toString(),
        shortCode: item.shortCode || "",
        url: item.url || (item.shortCode ? `https://www.instagram.com/p/${item.shortCode}/` : ""),
        caption: item.caption || "",
        timestamp: timestamp,
        likesCount: item.likesCount || 0,
        commentsCount: item.commentsCount || 0,
        displayUrl: proxiedDisplayUrl, // Use proxied URL (thumbnail for videos, first image for posts)
        images: proxiedImageUrls, // All images for carousel
        videos: proxiedVideoUrls, // All videos for carousel
        originalVideoUrls: originalVideoUrls, // Original video URLs as fallback
        media: proxiedMediaItems, // All media items (images + videos) in order
        type: item.type || (isVideo ? "Video" : "Image"),
      };
    });

    return NextResponse.json({ posts, success: true });
  } catch (error: any) {
    console.error("Error fetching Instagram posts:", error);
    return NextResponse.json(
      { 
        error: error.message || "Failed to fetch Instagram posts",
        details: error.toString()
      },
      { status: 500 }
    );
  }
}

