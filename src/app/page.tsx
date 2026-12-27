import { redirect } from "next/navigation";
import { isDatabaseConfigured } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { getDashboardData } from "@/lib/appointments";
import { DashboardClient } from "@/components/DashboardClient";
import { DemoDashboard } from "@/components/DemoDashboard";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  if (!isDatabaseConfigured()) {
    return <DemoDashboard />;
  }

  const currentUser = await getCurrentUser();
  if (!currentUser) {
    redirect("/login");
  }

  const { profiles, appointments } = await getDashboardData();

  return (
    <DashboardClient
      currentUser={currentUser}
      initialProfiles={profiles}
      initialAppointments={appointments}
    />
  );
}
