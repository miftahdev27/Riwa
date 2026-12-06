import Link from "next/link";
export default function NotFound() {
  return (
    <div className="grid min-h-screen place-items-center px-6 text-center">
      <div><p className="eyebrow">404</p><h1 className="mt-2 text-5xl font-semibold">Page not found</h1>
      <Link href="/" className="btn btn-primary mt-6">Back to RIWA</Link></div>
    </div>
  );
}
