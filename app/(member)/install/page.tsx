import Image from "next/image";
import Link from "next/link";
import { Screen } from "@/components/ui";

export default function Install() {
  return (
    <Screen title="Add to Home Screen" back="/home" lead="Open costosucks like an app, without the browser bars.">
      <div className="flex items-center gap-4">
        <Image src="/icons/apple.png" alt="" width={72} height={72} className="rounded-2xl ring-1 ring-line" />
        <span className="font-display text-2xl font-bold">costosucks</span>
      </div>
      <div>
        <h2>iPhone, in Safari</h2>
        <ol className="rows mt-2 list-decimal pl-6">
          {["Tap Share, the square with an arrow.", "Choose Add to Home Screen.", "Turn on Open as Web App.", "Tap Add."].map((s) => <li key={s} className="py-4 text-lg">{s}</li>)}
        </ol>
      </div>
      <div><h2>Android, in Chrome</h2><p className="mt-2 text-lg">Open the menu, then choose Add to Home screen or Install app.</p></div>
      <Link href="/home" className="btn w-full">Continue</Link>
    </Screen>
  );
}
