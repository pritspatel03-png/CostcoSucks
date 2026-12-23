export default function Loading() {
  return (
    <main className="grid min-h-[60vh] place-items-center" aria-busy="true">
      <span className="spinner spinner-lg" />
      <span className="sr-only">Loading</span>
    </main>
  );
}
