import { Suspense } from "react";
import { WorkspaceScreen } from "@/components/features/workspaces/workspace-screen";
import { Busy } from "@/components/features/shared";
export default async function Page({
  params,
}: {
  params: Promise<{ workspaceId: string }>;
}) {
  const { workspaceId } = await params;
  return (
    <Suspense fallback={<Busy />}>
      <WorkspaceScreen workspaceId={workspaceId} />
    </Suspense>
  );
}
