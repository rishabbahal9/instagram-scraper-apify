import { Button } from "@/components/ui/button";
import { ThemeToggle } from "@/components/theme-toggle";

export default function Home() {
  return (
    <>
      <div className="flex items-center justify-between p-4">
        <h1>Hello World</h1>
        <ThemeToggle />
      </div>
      <div className="p-4">
        <Button>Click me</Button>
      </div>
    </>
  );
}
