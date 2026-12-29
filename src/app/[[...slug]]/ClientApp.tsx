"use client";

import dynamic from "next/dynamic";
import { BrandLoader } from "@/components/common/BrandLoader";

const App = dynamic(() => import("@/App"), {
  ssr: false,
  loading: () => (
    <BrandLoader
      variant="fullscreen"
      message="Preparing your workspace"
      subtitle="Enterprise Resource Platform"
    />
  ),
});

export default function ClientApp() {
  return <App />;
}

