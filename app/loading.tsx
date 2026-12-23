export default function Loading() {
  return (
    <main className="mx-auto max-w-md px-5 py-12" aria-busy="true">
      <p className="sr-only">Loading</p>
      <div className="h-14 w-3/4 animate-pulse rounded-2xl bg-raise" />
      <div className="mt-8 h-40 animate-pulse rounded-2xl bg-raise" />
    </main>
  );
}
