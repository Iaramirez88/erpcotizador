import { NextResponse } from 'next/server'
import { WorkflowAuthzError } from '@/lib/workflows/authz'
import { WorkflowSecretKeyMissingError } from '@/lib/workflows/secrets'
import { WorkflowValidationError } from '@/lib/workflows/validation'

/** Traduce errores de autorización/secretos/validación de Workflows a respuestas HTTP. */
export function workflowErrorResponse(error: unknown): NextResponse {
  if (error instanceof WorkflowAuthzError) {
    return NextResponse.json(
      { error: error.message, code: error.code, capability: error.capability },
      { status: error.status },
    )
  }
  if (error instanceof WorkflowValidationError) {
    return NextResponse.json(
      { error: error.message, code: error.code, path: error.path },
      { status: error.status },
    )
  }
  if (error instanceof WorkflowSecretKeyMissingError) {
    return NextResponse.json({ error: error.message, code: 'SECRET_KEY_MISSING' }, { status: 500 })
  }
  throw error
}

export function isWorkflowHandledError(error: unknown): boolean {
  return (
    error instanceof WorkflowAuthzError ||
    error instanceof WorkflowSecretKeyMissingError ||
    error instanceof WorkflowValidationError
  )
}
