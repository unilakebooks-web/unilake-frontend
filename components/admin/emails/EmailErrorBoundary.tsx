"use client";

import { Component, type ReactNode } from "react";
import { Button } from "@/components/ui/button";

/** Keeps one bad field in an answer from taking the whole screen down: the rest of the admin stays usable. */
export class EmailErrorBoundary extends Component<
  { children: ReactNode; onBack?: () => void },
  { failed: boolean }
> {
  state = { failed: false };

  static getDerivedStateFromError() {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <div role="alert" className="space-y-3 bg-red-50 border border-red-200 rounded-2xl p-4 text-sm text-red-700">
        <p>This screen could not be shown because the server sent something unexpected. Nothing was changed.</p>
        <div className="flex gap-2">
          <Button
            variant="outline"
            onClick={() => this.setState({ failed: false })}
            className="rounded-xl"
          >
            Try again
          </Button>
          {this.props.onBack ? (
            <Button variant="ghost" onClick={this.props.onBack} className="rounded-xl">
              Back to list
            </Button>
          ) : null}
        </div>
      </div>
    );
  }
}
