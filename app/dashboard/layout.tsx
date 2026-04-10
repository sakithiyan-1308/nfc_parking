import Sidebar from "@/components/Sidebar";

// All dashboard pages fetch live data — skip static prerendering at build time.
export const dynamic = "force-dynamic";

export default function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen">
      <Sidebar />
      <main className="flex-1 overflow-auto bg-gray-950">{children}</main>
    </div>
  );
}
