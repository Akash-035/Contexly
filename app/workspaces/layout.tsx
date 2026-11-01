import { SessionGate } from "@/components/features/auth/session-provider";
export default function Layout({ children }: { children: React.ReactNode }) {
  return <SessionGate>{children}</SessionGate>;
}
