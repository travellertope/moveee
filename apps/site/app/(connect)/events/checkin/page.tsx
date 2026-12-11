import { redirect } from "next/navigation";
import { getServerSession } from "next-auth/next";
import { authOptions } from "@/lib/auth";
import EventCheckinClient from "./EventCheckinClient";

export const metadata = { title: { absolute: "Event Check-in | Moveee" } };

export default async function EventCheckinPage({
  searchParams,
}: {
  searchParams: Promise<{ id?: string; t?: string }>;
}) {
  const { id, t } = await searchParams;

  if (!id || !t) {
    redirect("/events");
  }

  const session = await getServerSession(authOptions);
  if (!session) {
    redirect(`/login?callbackUrl=${encodeURIComponent(`/events/checkin?id=${id}&t=${t}`)}`);
  }

  return <EventCheckinClient eventId={id} token={t} />;
}
