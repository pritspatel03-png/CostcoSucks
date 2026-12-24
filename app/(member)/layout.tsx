import { PushSync } from "@/components/push-toggle";
import { TabBar } from "@/components/tab-bar";
import { Transition } from "@/components/transition";

export default function MemberLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {/* Room underneath so the last row is never hidden behind the bar. */}
      <div className="pb-[calc(4rem+env(safe-area-inset-bottom))]">
        <Transition>{children}</Transition>
      </div>
      <TabBar />
      <PushSync />
    </>
  );
}
