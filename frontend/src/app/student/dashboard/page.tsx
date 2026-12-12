import ProtectedDashboardGate from "@/components/protected-dashboard-gate";

export default function StudentDashboardPage() {
  return <ProtectedDashboardGate portal="student" />;
}
