import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { redirect } from "next/navigation";

export const dynamic = "force-dynamic";

export const metadata = { title: { absolute: "My Portfolio | Moveee" } };

export default async function PortfolioPage() {
  const session = (await getServerSession(authOptions as any)) as any;
  if (!session?.user) redirect("/login?callbackUrl=/member/portfolio");
  const username = (session.user as any)?.username;
  if (username) redirect(`/connect/${username}?tab=portfolio`);
  redirect("/feed");
}
