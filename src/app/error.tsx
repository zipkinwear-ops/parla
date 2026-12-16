"use client";

import { useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Mascot } from "@/components/ui/mascot";

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  return (
    <main className="grid min-h-[80vh] place-items-center px-6 text-center">
      <div className="flex flex-col items-center">
        <Mascot mood="thinking" size={110} />
        <h1 className="mt-4 text-2xl font-extrabold">Bir şeyler ters gitti · Something went wrong</h1>
        {error.digest && <p className="mt-2 text-sm text-ink-faint">Ref: {error.digest}</p>}
        <Button onClick={reset} className="mt-6">
          Tekrar dene · Try again
        </Button>
      </div>
    </main>
  );
}
