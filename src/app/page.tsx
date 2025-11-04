import { ThemeToggle } from "@/components/theme-toggle";
import { InstagramPosts } from "@/components/instagram-posts";

export default function Home() {
  return (
    <>
      <div className="flex items-center justify-between p-4 border-b">
        <h1 className="text-2xl font-bold">Instagram Scraper</h1>
        <ThemeToggle />
      </div>
      <div className="min-h-screen">
        <InstagramPosts />
      </div>
    </>
  );
}
