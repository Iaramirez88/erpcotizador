import type { Prisma } from '@prisma/client'

type CrmDeleteClient = Prisma.TransactionClient

/**
 * Elimina una oportunidad del pipeline y su rastro comercial directo de forma
 * coordinada, sin tocar el lead ni sus conversaciones:
 *
 * - Actividades vinculadas a la oportunidad (cambios de etapa, notas, etc.).
 * - Tareas vinculadas a la oportunidad (agenda, calendario y el seguimiento
 *   automático del pipeline), incluidas sus subtareas.
 * - La oportunidad en sí.
 *
 * Las conversaciones del lead se conservan: solo se desvinculan de la
 * oportunidad (la FK `opportunityId` queda en `NULL`).
 *
 * Devuelve la cantidad de oportunidades eliminadas.
 */
export async function deleteCrmOpportunityCascade(
  client: CrmDeleteClient,
  args: { empresaId: string; opportunityId: string }
): Promise<number> {
  const { empresaId, opportunityId } = args

  const opportunity = await client.crmOpportunity.findUnique({
    where: { id: opportunityId },
    select: { id: true, empresaId: true },
  })
  if (!opportunity || opportunity.empresaId !== empresaId) return 0

  // Actividades de la oportunidad.
  await client.crmActivity.deleteMany({
    where: { opportunityId, empresaId },
  })

  // Tareas vinculadas a la oportunidad y sus subtareas dependientes.
  const directTasks = await client.crmTask.findMany({
    where: { empresaId, opportunityId },
    select: { id: true },
  })
  const taskIds = new Set(directTasks.map((task) => task.id))

  let frontier = Array.from(taskIds)
  for (let depth = 0; depth < 12 && frontier.length; depth += 1) {
    const children = await client.crmTask.findMany({
      where: { empresaId, parentTaskId: { in: frontier } },
      select: { id: true },
    })
    const newIds = children
      .filter((child) => !taskIds.has(child.id))
      .map((child) => child.id)
    if (!newIds.length) break
    newIds.forEach((id) => taskIds.add(id))
    frontier = newIds
  }

  if (taskIds.size) {
    await client.crmTask.deleteMany({
      where: { id: { in: Array.from(taskIds) }, empresaId },
    })
  }

  // Finalmente, la oportunidad.
  const result = await client.crmOpportunity.deleteMany({
    where: { id: opportunityId, empresaId },
  })

  return result.count
}
