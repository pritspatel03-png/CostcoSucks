import { Transition } from "@/components/transition";

export default function MemberLayout({ children }: { children: React.ReactNode }) {
  return <Transition>{children}</Transition>;
}
