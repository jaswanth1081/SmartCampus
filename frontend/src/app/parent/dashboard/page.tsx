import ProtectedDashboardGate from "@/components/protected-dashboard-gate";

export default function ParentDashboardPage() {
  return <ProtectedDashboardGate portal="parent" />;
}
