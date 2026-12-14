import React from 'react';
import { Link } from 'react-router-dom';
import { FileQuestion } from 'lucide-react';

export const NotFound: React.FC = () => (
  <div className="flex min-h-screen flex-col items-center justify-center bg-gray-50 p-6 text-center dark:bg-gray-900">
    <FileQuestion className="h-12 w-12 text-gray-400" />
    <h1 className="mt-4 text-2xl font-semibold text-gray-900 dark:text-gray-100">
      Page not found
    </h1>
    <p className="mt-2 max-w-sm text-sm text-gray-600 dark:text-gray-400">
      The page you are looking for does not exist, or you followed an outdated link.
    </p>
    <Link to="/dashboard" className="btn-primary mt-6">
      Back to dashboard
    </Link>
  </div>
);

export default NotFound;
