import { AlertCircle } from "lucide-react";
import { useAuth } from "@/app/hooks/useAuth";
import { getErrorCode, getErrorMessage } from "@/lib/utils";
import { RetryButton } from "@/components/shared/RetryButton";

interface MyDataErrorProps {
  error: unknown;
  fallback: string;
  onRetry?: () => void;
}

/** An error in the page itself, with a way to sign in again when the session has ended. */
export function MyDataError({ error, fallback, onRetry }: MyDataErrorProps) {
  const { logout } = useAuth();
  const signedOut = getErrorCode(error) === "UNAUTHORIZED";

  return (
    <div
      role="alert"
      className="flex flex-col sm:flex-row sm:items-center gap-3 p-4 bg-red-50 border border-red-200 rounded-2xl text-sm font-semibold text-red-700"
    >
      <AlertCircle className="w-5 h-5 shrink-0" />
      <p className="flex-1">
        {signedOut ? "Please sign in again to continue." : getErrorMessage(error, fallback)}
      </p>
      {signedOut ? (
        // Signing out first clears the old cookie, which would otherwise keep the login page closed.
        <button
          type="button"
          onClick={() => logout("/login")}
          className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl cursor-pointer"
        >
          Sign in
        </button>
      ) : (
        onRetry && (
          <RetryButton
            onRetry={onRetry}
            className="px-4 py-2 bg-red-600 hover:bg-red-700 text-white rounded-xl cursor-pointer"
          >
            Try Again
          </RetryButton>
        )
      )}
    </div>
  );
}
