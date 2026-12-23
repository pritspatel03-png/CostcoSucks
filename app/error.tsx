"use client";
export default function Error({ reset }: { reset: () => void }) {
  return (
    <main className="mx-auto max-w-md px-5 py-12">
      <h1>That didn&apos;t load</h1>
      <p className="mt-4 text-soft">Check your connection, then try again.</p>
      <button className="btn mt-8 w-full" onClick={reset}>Try again</button>
    </main>
  );
}
