import React from "react";
import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function NotFound() {
  return (
    <div className="flex min-h-[70vh] flex-col items-center justify-center px-4 text-center">
      <div className="flex h-24 w-24 items-center justify-center rounded-full orbit-border font-heading text-2xl font-bold">
        404
      </div>
      <h1 className="mt-6 font-heading text-3xl font-bold">Lost in Orbit</h1>
      <p className="mt-2 max-w-md text-sm text-foreground-muted">
        The page or gadget you are looking for is not on this ring.
      </p>
      <Link href="/" className="mt-6">
        <Button variant="primary">Back to RG Gadget</Button>
      </Link>
    </div>
  );
}

