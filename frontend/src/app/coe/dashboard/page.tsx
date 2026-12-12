import ProtectedDashboardGate from "@/components/protected-dashboard-gate";

export default function CoeDashboardPage() {
  return <ProtectedDashboardGate portal="coe" />;
}
