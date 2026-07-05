import { ErrorBoundary as ReactErrorBoundary } from 'react-error-boundary';
import { AlertCircle } from 'lucide-react';
import { ReactNode } from 'react';

interface Props {
  children?: ReactNode;
  fallback?: ReactNode;
}

export function ErrorBoundary({ children, fallback }: Props) {
  return (
    <ReactErrorBoundary
      fallbackRender={({ error, resetErrorBoundary }) => {
        if (fallback) return fallback as any;
        return (
          <div className="flex h-full min-h-[400px] w-full flex-col items-center justify-center bg-gray-50 p-6 text-center rounded-xl border border-gray-200">
            <AlertCircle className="h-16 w-16 text-red-500 mb-4" />
            <h1 className="text-2xl font-bold text-gray-900 mb-2">Something went wrong</h1>
            <p className="text-gray-500 mb-6 max-w-md">
              We encountered an unexpected error displaying this component.
            </p>
            <div className="bg-gray-100 p-4 rounded-md text-xs text-left max-w-xl w-full overflow-auto text-gray-800 mb-6 font-mono whitespace-pre-wrap">
               {error.message}
            </div>
            <button 
              className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 font-medium"
              onClick={() => {
                resetErrorBoundary();
                window.location.reload();
              }}
            >
              Refresh Application
            </button>
          </div>
        );
      }}
    >
      {children}
    </ReactErrorBoundary>
  );
}
