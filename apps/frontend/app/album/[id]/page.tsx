import AlbumPageClient from "./album-page-client"

export default async function AlbumPage({
  params,
}: {
  params: Promise<{ id: string }>
}) {
  const { id } = await params
  return <AlbumPageClient id={id} />
}
