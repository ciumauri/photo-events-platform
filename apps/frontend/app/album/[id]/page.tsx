import EventPageClient from "./event-page-client"

export default async function AlbumPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <EventPageClient id={id} />
}
