/**
 * F0 · Migración de secretos y saneamiento histórico de Workflows.
 *
 * Qué hace (idempotente, repetible):
 * 1) Cifra con AES-256-GCM (`enc:v1:`) los secretos que estén en claro en
 *    `definitionJson` (authToken, authPassword, cabeceras sensibles) y en
 *    `triggerJson.auth.secret`. Omite los valores ya cifrados.
 * 2) Con `--rotate`, re-cifra los secretos existentes con `WORKFLOW_SECRET_KEY`
 *    (usando `WORKFLOW_SECRET_KEY_PREVIOUS` para descifrar si hace falta).
 * 3) Redacta y trunca `workflow_run_steps.inputJson/outputJson` y
 *    `workflow_runs.triggerPayloadJson/outputJson` históricos (P2).
 *
 * Ejecutar:
 *   npx tsx scripts/migrate-workflow-secrets.ts --dry-run
 *   npx tsx scripts/migrate-workflow-secrets.ts
 *   npx tsx scripts/migrate-workflow-secrets.ts --rotate
 *
 * Opcionales:
 *   --empresa <empresaId>
 *   --batch <n>   (por defecto 200)
 */

import dotenv from 'dotenv'
import { Pool } from 'pg'
import { PrismaPg } from '@prisma/adapter-pg'
import { PrismaClient } from '.prisma/client/default'
import {
  encryptWorkflowDefinitionSecrets,
  encryptWorkflowTriggerSecrets,
  redactAndTruncate,
  rotateWorkflowDefinitionSecrets,
  rotateWorkflowTriggerSecrets,
} from '../src/lib/workflows/secrets'
import {
  RUN_OUTPUT_MAX_BYTES,
  RUN_TRIGGER_PAYLOAD_MAX_BYTES,
  STEP_INPUT_MAX_BYTES,
  STEP_OUTPUT_MAX_BYTES,
} from '../src/lib/workflows/limits'

dotenv.config()

type Args = {
  dryRun: boolean
  rotate: boolean
  empresaId?: string
  batchSize: number
}

function parseArgs(argv: string[]): Args {
  const args: Args = { dryRun: false, rotate: false, batchSize: 200 }
  for (let i = 0; i < argv.length; i++) {
    const token = argv[i]
    if (token === '--dry-run') {
      args.dryRun = true
      continue
    }
    if (token === '--rotate') {
      args.rotate = true
      continue
    }
    if (token === '--empresa') {
      args.empresaId = argv[i + 1]
      i++
      continue
    }
    if (token === '--batch') {
      const value = Number(argv[i + 1])
      if (Number.isFinite(value) && value > 0) args.batchSize = Math.floor(value)
      i++
      continue
    }
  }
  if (!args.empresaId && process.env.EMPRESA_ID) args.empresaId = process.env.EMPRESA_ID
  return args
}

function serialize(value: unknown): string {
  return JSON.stringify(value ?? null)
}

async function main() {
  const args = parseArgs(process.argv.slice(2))

  if (!process.env.DATABASE_URL) {
    throw new Error('Falta DATABASE_URL en el entorno (.env)')
  }
  if (!process.env.WORKFLOW_SECRET_KEY?.trim()) {
    throw new Error('Falta WORKFLOW_SECRET_KEY: no se pueden cifrar secretos sin la clave.')
  }

  const pool = new Pool({ connectionString: process.env.DATABASE_URL })
  const prisma = new PrismaClient({ adapter: new PrismaPg(pool) })
  const empresaWhere = args.empresaId ? { empresaId: args.empresaId } : {}

  const summary = {
    workflowsScanned: 0,
    workflowsUpdated: 0,
    stepsScanned: 0,
    stepsUpdated: 0,
    runsScanned: 0,
    runsUpdated: 0,
    errors: 0,
  }

  console.log(
    `Migración de secretos de workflows · dryRun=${args.dryRun} · rotate=${args.rotate} · empresa=${args.empresaId ?? 'todas'}`,
  )

  try {
    // 1) Workflows: cifrado o rotación de secretos
    let workflowCursor: string | undefined
    while (true) {
      const workflows = await prisma.workflow.findMany({
        where: empresaWhere,
        orderBy: { id: 'asc' },
        take: args.batchSize,
        ...(workflowCursor ? { cursor: { id: workflowCursor }, skip: 1 } : {}),
        select: { id: true, definitionJson: true, triggerJson: true },
      })
      if (!workflows.length) break
      workflowCursor = workflows[workflows.length - 1]?.id

      for (const workflow of workflows) {
        summary.workflowsScanned += 1
        try {
          const nextDefinition = args.rotate
            ? rotateWorkflowDefinitionSecrets(workflow.definitionJson)
            : encryptWorkflowDefinitionSecrets(workflow.definitionJson)
          const nextTrigger = args.rotate
            ? rotateWorkflowTriggerSecrets(workflow.triggerJson)
            : encryptWorkflowTriggerSecrets(workflow.triggerJson)

          const changed = serialize(nextDefinition) !== serialize(workflow.definitionJson)
            || serialize(nextTrigger) !== serialize(workflow.triggerJson)
          if (!changed) continue

          summary.workflowsUpdated += 1
          if (!args.dryRun) {
            await prisma.workflow.update({
              where: { id: workflow.id },
              data: {
                definitionJson: nextDefinition as never,
                triggerJson: nextTrigger as never,
              },
            })
          }
        } catch (error) {
          summary.errors += 1
          console.error(`[workflow ${workflow.id}]`, error instanceof Error ? error.message : error)
        }
      }
    }

    // 2) Pasos históricos: redacción + truncado
    let stepCursor: string | undefined
    while (true) {
      const steps = await prisma.workflowRunStep.findMany({
        where: empresaWhere,
        orderBy: { id: 'asc' },
        take: args.batchSize,
        ...(stepCursor ? { cursor: { id: stepCursor }, skip: 1 } : {}),
        select: { id: true, inputJson: true, outputJson: true },
      })
      if (!steps.length) break
      stepCursor = steps[steps.length - 1]?.id

      for (const step of steps) {
        summary.stepsScanned += 1
        try {
          const nextInput = step.inputJson === null
            ? null
            : redactAndTruncate(step.inputJson, STEP_INPUT_MAX_BYTES)
          const nextOutput = step.outputJson === null
            ? null
            : redactAndTruncate(step.outputJson, STEP_OUTPUT_MAX_BYTES)

          const changed = serialize(nextInput) !== serialize(step.inputJson)
            || serialize(nextOutput) !== serialize(step.outputJson)
          if (!changed) continue

          summary.stepsUpdated += 1
          if (!args.dryRun) {
            await prisma.workflowRunStep.update({
              where: { id: step.id },
              data: {
                ...(nextInput !== null ? { inputJson: nextInput as never } : {}),
                ...(nextOutput !== null ? { outputJson: nextOutput as never } : {}),
              },
            })
          }
        } catch (error) {
          summary.errors += 1
          console.error(`[workflowRunStep ${step.id}]`, error instanceof Error ? error.message : error)
        }
      }
    }

    // 3) Runs históricos: payload y salida redactados/acotados
    let runCursor: string | undefined
    while (true) {
      const runs = await prisma.workflowRun.findMany({
        where: empresaWhere,
        orderBy: { id: 'asc' },
        take: args.batchSize,
        ...(runCursor ? { cursor: { id: runCursor }, skip: 1 } : {}),
        select: { id: true, triggerPayloadJson: true, outputJson: true },
      })
      if (!runs.length) break
      runCursor = runs[runs.length - 1]?.id

      for (const run of runs) {
        summary.runsScanned += 1
        try {
          const nextPayload = redactAndTruncate(run.triggerPayloadJson, RUN_TRIGGER_PAYLOAD_MAX_BYTES)
          const nextOutput = run.outputJson === null
            ? null
            : redactAndTruncate(run.outputJson, RUN_OUTPUT_MAX_BYTES)

          const changed = serialize(nextPayload) !== serialize(run.triggerPayloadJson)
            || serialize(nextOutput) !== serialize(run.outputJson)
          if (!changed) continue

          summary.runsUpdated += 1
          if (!args.dryRun) {
            await prisma.workflowRun.update({
              where: { id: run.id },
              data: {
                triggerPayloadJson: nextPayload as never,
                ...(nextOutput !== null ? { outputJson: nextOutput as never } : {}),
              },
            })
          }
        } catch (error) {
          summary.errors += 1
          console.error(`[workflowRun ${run.id}]`, error instanceof Error ? error.message : error)
        }
      }
    }
  } finally {
    await prisma.$disconnect()
    await pool.end()
  }

  console.log('Resumen de la migración de secretos de workflows:')
  console.log(JSON.stringify(summary, null, 2))
  if (args.dryRun) {
    console.log('Modo --dry-run: no se escribió ningún dato. Ejecuta sin --dry-run para aplicar.')
  }
}

main().catch((error) => {
  console.error('Migración de secretos de workflows falló:', error)
  process.exitCode = 1
})
