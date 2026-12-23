import { Transition } from "@/components/transition";

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return <Transition>{children}</Transition>;
}
