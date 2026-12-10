import { notFound } from "next/navigation";
import ClientApp from "./ClientApp";

export const dynamic = "force-dynamic";
export const dynamicParams = true;

export default async function CatchAllPage({
  params,
}: {
  params: Promise<{ slug?: string[] }>;
}) {
  const { slug } = await params;
  // Never serve the SPA HTML shell for missing Next.js chunks/assets, which would trigger "Unexpected token '<'".
  if (slug?.[0] === "_next") {
    notFound();
  }
  return <ClientApp />;
}
