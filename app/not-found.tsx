import Link from "next/link";
export default function NotFound() {
  return (
    <main className="mx-auto max-w-md px-5 py-12">
      <h1>Nothing here</h1>
      <p className="mt-4 text-soft">It was deleted, or you&apos;re not in that group.</p>
      <Link href="/" className="btn mt-8 w-full">Go home</Link>
    </main>
  );
}
