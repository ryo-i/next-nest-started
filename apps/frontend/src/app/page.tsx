import { InteractiveDemo } from "@/features/interactive-demo";
import { Persons } from "@/features/persons";

export default function Home() {
  return (
    <main className="min-h-screen bg-slate-100 px-4 py-12 sm:px-6 lg:px-8">
      <div className="mx-auto grid w-full max-w-3xl gap-6">
        <Persons />
        <InteractiveDemo />
      </div>
    </main>
  );
}
