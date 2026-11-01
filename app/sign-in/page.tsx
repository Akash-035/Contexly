import { Suspense } from "react";
import { SignIn } from "@/components/features/auth/sign-in";
import { Busy } from "@/components/features/shared";
export default function Page() {
  return (
    <Suspense fallback={<Busy />}>
      <SignIn />
    </Suspense>
  );
}
