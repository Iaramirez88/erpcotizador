'use client'

import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useWebsiteServicesDialog } from './website-services-dialog-context'

export default function WebsiteServicesNewServiceButton() {
  const dialog = useWebsiteServicesDialog()

  return (
    <Button className="rounded-xl" onClick={() => dialog?.requestCreateService()}>
      <Plus className="mr-2 h-4 w-4" />
      Nuevo servicio
    </Button>
  )
}
