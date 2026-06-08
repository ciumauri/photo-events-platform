import ConvitePageClient from "./convite-page-client"

export default async function ConvitePage({
  params,
}: {
  params: Promise<{ token: string }>
}) {
  const { token } = await params
  return <ConvitePageClient token={token} />
}
