import type { Metadata } from "next";
import { Suspense, type ReactNode } from "react";
import { ConvexAuthNextjsServerProvider } from "@/lib/convexAuth";

export const metadata: Metadata = {
  title: "TEDxUniversidad Politecnica Madrid",
  robots: { index: false },
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="es">
      <body>
        <Suspense>
          <ConvexAuthNextjsServerProvider>{children}</ConvexAuthNextjsServerProvider>
        </Suspense>
      </body>
    </html>
  );
}
