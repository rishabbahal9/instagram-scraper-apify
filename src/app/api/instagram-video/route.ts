import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  try {
    const searchParams = request.nextUrl.searchParams;
    const videoUrl = searchParams.get("url");
    const range = request.headers.get("range");

    if (!videoUrl) {
      return NextResponse.json(
        { error: "Video URL is required" },
        { status: 400 }
      );
    }

    // Validate that the URL is from Instagram/Facebook CDN
    const isValidSource = 
      videoUrl.includes("cdninstagram.com") || 
      videoUrl.includes("instagram.com") ||
      videoUrl.includes("fbcdn.net") ||
      videoUrl.includes("fb.com");
    
    if (!isValidSource) {
      return NextResponse.json(
        { error: "Invalid video source" },
        { status: 400 }
      );
    }

    // Decode the URL if it's encoded
    let decodedUrl: string;
    try {
      decodedUrl = decodeURIComponent(videoUrl);
    } catch (e) {
      decodedUrl = videoUrl; // If decoding fails, use original
    }
    
    console.log("Fetching video from:", decodedUrl.substring(0, 100) + "...");
    
    // Build headers for the request - minimal headers to avoid detection
    // Don't use compression for video - we need raw bytes
    const fetchHeaders: Record<string, string> = {
      "User-Agent": "Mozilla/5.0 (iPhone; CPU iPhone OS 16_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.0 Mobile/15E148 Safari/604.1",
      "Referer": "https://www.instagram.com/",
      "Accept": "video/mp4,video/*,*/*;q=0.8",
      "Accept-Language": "en-US,en;q=0.9",
      "Accept-Encoding": "identity", // No compression - we need raw video bytes
    };

    // Add Range header for video seeking
    if (range) {
      fetchHeaders["Range"] = range;
    }

    // Fetch the video from Instagram/Facebook CDN with mobile-like headers
    // Instagram often blocks requests that don't look like they're from a real mobile device
    const videoResponse = await fetch(decodedUrl, {
      headers: fetchHeaders,
      redirect: "follow",
      credentials: "omit",
    });

    if (!videoResponse.ok) {
      console.error("Video fetch failed:", videoResponse.status, videoResponse.statusText);
      const errorText = await videoResponse.text().catch(() => "Unknown error");
      console.error("Error details:", errorText.substring(0, 200));
      console.error("Response headers:", Object.fromEntries(videoResponse.headers.entries()));
      
      // If we get a 403, try returning the original URL as a fallback
      // The browser might be able to load it directly
      if (videoResponse.status === 403) {
        return NextResponse.json(
          { 
            error: "Video access forbidden by Instagram CDN. The video URL may require authentication or may be expired.",
            originalUrl: decodedUrl,
            status: 403
          },
          { status: 403 }
        );
      }
      
      return NextResponse.json(
        { 
          error: `Failed to fetch video: ${videoResponse.status} ${videoResponse.statusText}`,
          status: videoResponse.status
        },
        { status: videoResponse.status }
      );
    }

    // Log successful response details
    console.log("Video fetch successful:", {
      status: videoResponse.status,
      contentType: videoResponse.headers.get("content-type"),
      contentLength: videoResponse.headers.get("content-length"),
      hasBody: !!videoResponse.body
    });

    // Determine content type - ensure it's a video format
    let contentType = videoResponse.headers.get("content-type");
    
    // Validate that we actually got a video response by checking content-type header
    if (!contentType || (!contentType.startsWith("video/") && !contentType.includes("octet-stream") && !contentType.includes("application"))) {
      // If content-type suggests it's not a video, log it but try to proceed
      console.warn("Unexpected content-type for video:", contentType);
      
      // Try to determine from URL
      if (decodedUrl.includes(".mp4") || decodedUrl.includes("mp4")) {
        contentType = "video/mp4";
      } else if (decodedUrl.includes(".webm")) {
        contentType = "video/webm";
      } else {
        contentType = "video/mp4"; // Default to mp4
      }
      
      console.log("Using content-type:", contentType);
    }

    const contentLength = videoResponse.headers.get("content-length");
    const acceptRanges = videoResponse.headers.get("accept-ranges") || "bytes";

    // Handle partial content (206) for video seeking
    const status = videoResponse.status === 206 ? 206 : 200;
    const responseHeaders: Record<string, string> = {
      "Content-Type": contentType,
      "Cache-Control": "public, max-age=3600, s-maxage=3600, stale-while-revalidate=86400",
      "Accept-Ranges": acceptRanges,
      "X-Content-Type-Options": "nosniff",
    };

    // Add content length if available
    if (contentLength) {
      responseHeaders["Content-Length"] = contentLength;
    }

    // Add Range response headers if this is a partial content request
    if (status === 206) {
      const contentRange = videoResponse.headers.get("content-range");
      if (contentRange) {
        responseHeaders["Content-Range"] = contentRange;
      }
    }

    // Always stream the response - don't load entire video into memory
    // This is more efficient and prevents format errors
    if (!videoResponse.body) {
      return NextResponse.json(
        { error: "Video response has no body" },
        { status: 500 }
      );
    }

    // Stream the video response directly
    return new NextResponse(videoResponse.body, {
      status,
      headers: responseHeaders,
    });
  } catch (error: any) {
    console.error("Error proxying video:", error);
    return NextResponse.json(
      { error: "Failed to proxy video", details: error.message },
      { status: 500 }
    );
  }
}

