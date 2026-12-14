import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="container-page flex min-h-[60vh] flex-col items-center justify-center text-center">
      <p className="text-sm font-medium text-brand-600 dark:text-brand-300">404</p>
      <h1 className="mt-2 text-3xl font-bold tracking-tight text-gray-900 dark:text-gray-50">
        Page not found
      </h1>
      <p className="mt-3 max-w-md text-gray-600 dark:text-gray-400">
        That URL does not match a published post or page. It may have been renamed.
      </p>
      <Link
        href="/"
        className="mt-8 rounded-xl bg-brand-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-brand-700"
      >
        Back home
      </Link>
    </div>
  );
}
