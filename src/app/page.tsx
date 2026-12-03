import { IslandCard } from "@/components/ui/island-card";

export default function HomePage() {
  return (
    <main className="mx-auto flex min-h-screen max-w-md items-center justify-center px-4">
      <IslandCard className="w-full text-center">
        <h1 className="font-display text-2xl font-extrabold text-island-bark">
          Sổ Đảo Xanh
        </h1>
        <p className="mt-2 text-sm font-semibold text-island-bark-muted">
          Đang khởi tạo hệ thống...
        </p>
      </IslandCard>
    </main>
  );
}
