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

    const { username } = await request.json();

    if (!username || typeof username !== "string") {
      return NextResponse.json(
        { error: "Instagram username is required" },
        { status: 400 }
      );
    }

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
      resultsLimit: 5, // Fetch up to 5 posts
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

      // Collect all images from the post
      let allImageUrls: string[] = [];

      // Add displayUrl if it exists
      if (item.displayUrl) {
        allImageUrls.push(item.displayUrl);
      }

      // Add images from the images array
      if (item.images && Array.isArray(item.images)) {
        for (const imgUrl of item.images) {
          if (imgUrl && !allImageUrls.includes(imgUrl)) {
            allImageUrls.push(imgUrl);
          }
        }
      }

      // For Sidecar posts, add child post images
      if (item.childPosts && Array.isArray(item.childPosts)) {
        for (const childPost of item.childPosts) {
          if (childPost.displayUrl && !allImageUrls.includes(childPost.displayUrl)) {
            allImageUrls.push(childPost.displayUrl);
          }
        }
      }

      // Get display URL - prefer displayUrl, fallback to first image
      let displayUrl = allImageUrls[0] || "";

      // Proxy all image URLs through our API to avoid CORS issues
      const proxyImageUrl = (url: string): string => {
        if (!url) return "";
        // Ensure we're proxying Instagram URLs
        if (url.includes("cdninstagram.com") || 
            url.includes("fbcdn.net") || 
            url.includes("instagram.com")) {
          return `/api/instagram-image?url=${encodeURIComponent(url)}`;
        }
        return url;
      };

      const proxiedDisplayUrl = proxyImageUrl(displayUrl);
      const proxiedImageUrls = allImageUrls.map(proxyImageUrl).filter(url => url !== "");

      return {
        id: item.id || item.shortCode || Math.random().toString(),
        shortCode: item.shortCode || "",
        url: item.url || (item.shortCode ? `https://www.instagram.com/p/${item.shortCode}/` : ""),
        caption: item.caption || "",
        timestamp: timestamp,
        likesCount: item.likesCount || 0,
        commentsCount: item.commentsCount || 0,
        displayUrl: proxiedDisplayUrl, // Use proxied URL (first image for compatibility)
        images: proxiedImageUrls, // All images for carousel
        type: item.type || "Image",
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

