import Link from "next/link"
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card"
import { tServer } from "@/lib/i18n/server"

export default async function AuthErrorPage({
  searchParams,
}: {
  searchParams?: { error?: string; code?: string }
}) {
  const error = typeof searchParams?.error === "string" ? searchParams.error : null
  const code = typeof searchParams?.code === "string" ? searchParams.code : null

  let message: string
  if (code === "ACCOUNT_LOCKED") {
    message = await tServer('auth.error.accountLocked')
  } else if (code === "ACCOUNT_SUSPENDED") {
    message = await tServer('auth.error.accountSuspended')
  } else if (code === "EMAIL_NOT_VERIFIED") {
    message = await tServer('auth.error.emailNotVerified')
  } else if (error === "CredentialsSignin") {
    message = await tServer('auth.error.credentials')
  } else if (error === "EMAIL_NOT_VERIFIED") {
    message = await tServer('auth.error.emailNotVerified')
  } else if (error) {
    message = `${await tServer('auth.error.prefix')}${error}`
  } else {
    message = await tServer('auth.error.generic')
  }

  const title = await tServer('auth.error.title')
  const backToLogin = await tServer('auth.common.backToLogin')

  return (
    <Card className="w-full max-w-md border-0 shadow-sm">
        <CardHeader>
          <CardTitle className="text-2xl text-center">{title}</CardTitle>
          <CardDescription className="text-center">{message}</CardDescription>
        </CardHeader>
        <CardContent className="text-center">
          <Link href="/auth/login" className="text-blue-600 hover:underline font-medium">
            {backToLogin}
          </Link>
        </CardContent>
    </Card>
  )
}
