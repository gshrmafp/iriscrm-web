"use client";

import { PageHeader } from "@/components/layout/page-header";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { HR_PERMISSIONS, useMyPermissions } from "@/features/auth/use-my-permissions";
import { GeofencesTab } from "@/features/hrms/attendance/components/geofences-tab";
import { ShiftsTab } from "@/features/hrms/attendance/components/shifts-tab";

export default function AttendanceSettingsPage() {
  const { has, isLoading } = useMyPermissions();
  if (!isLoading && !has(HR_PERMISSIONS.SHIFT_MANAGE)) {
    return (
      <div className="space-y-4">
        <PageHeader title="Attendance settings" />
        <p className="text-sm text-muted-foreground">Only HR can manage office locations and shifts.</p>
      </div>
    );
  }
  return (
    <div className="space-y-6">
      <PageHeader title="Attendance settings" description="Office geofences where people can punch, and the shifts that decide late and half-day marks." />
      <Tabs defaultValue="geofences">
        <TabsList>
          <TabsTrigger value="geofences">Office geofences</TabsTrigger>
          <TabsTrigger value="shifts">Shifts</TabsTrigger>
        </TabsList>
        <TabsContent value="geofences" className="mt-4">
          <GeofencesTab />
        </TabsContent>
        <TabsContent value="shifts" className="mt-4">
          <ShiftsTab />
        </TabsContent>
      </Tabs>
    </div>
  );
}
