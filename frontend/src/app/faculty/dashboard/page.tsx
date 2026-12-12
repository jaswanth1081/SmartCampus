import ProtectedDashboardGate from "@/components/protected-dashboard-gate";

export default function FacultyDashboardPage() {
  return <ProtectedDashboardGate portal="faculty" />;
}
