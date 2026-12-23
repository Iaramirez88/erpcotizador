'use client'

import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'

type WebsiteServicesDialogContextValue = {
  createRequestId: number
  requestCreateService: () => void
}

const WebsiteServicesDialogContext = createContext<WebsiteServicesDialogContextValue | null>(null)

export function WebsiteServicesDialogProvider({ children }: { children: ReactNode }) {
  const [createRequestId, setCreateRequestId] = useState(0)
  const requestCreateService = useCallback(() => setCreateRequestId((current) => current + 1), [])
  const value = useMemo(
    () => ({ createRequestId, requestCreateService }),
    [createRequestId, requestCreateService]
  )

  return <WebsiteServicesDialogContext.Provider value={value}>{children}</WebsiteServicesDialogContext.Provider>
}

export function useWebsiteServicesDialog() {
  return useContext(WebsiteServicesDialogContext)
}
