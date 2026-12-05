import 'dotenv/config'
import { prisma } from '../src/lib/prisma'
import { getCampaign, listCampaigns } from '../src/lib/marketing/campaigns'
import { previewAudience, snapshotAudience } from '../src/lib/marketing/audiences'
import { setContactConsent } from '../src/lib/marketing/consent'

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message)
}

/**
 * Smoke de aislamiento multi-empresa (IDOR/BOLA) a nivel de datos.
 * Crea dos tenants A y B, y verifica que desde A no se pueda acceder,
 * listar ni materializar datos de B modificando IDs.
 */
async function main() {
  const suffix = Date.now()

  const empresaA = await prisma.empresa.create({ data: { nombre: `Tenant A ${suffix}`, nit: `900000000A${suffix}` } })
  const empresaB = await prisma.empresa.create({ data: { nombre: `Tenant B ${suffix}`, nit: `900000000B${suffix}` } })

  const userA = await prisma.user.create({ data: { email: `tenant-a-${suffix}@test.local`, name: 'User A' } })
  const userB = await prisma.user.create({ data: { email: `tenant-b-${suffix}@test.local`, name: 'User B' } })

  const contactA = await prisma.crmContact.create({
    data: { empresaId: empresaA.id, nombre: 'Contacto A', celular: `3000000${suffix % 100000}`.padStart(10, '0'), createdById: userA.id },
  })
  const contactB = await prisma.crmContact.create({
    data: { empresaId: empresaB.id, nombre: 'Contacto B', celular: `3111111${suffix % 100000}`.padStart(10, '0'), createdById: userB.id },
  })

  const clienteA = await prisma.cliente.create({ data: { empresaId: empresaA.id, nombre: 'Cliente A', tipoDocumento: 'NIT', documento: `A${suffix}` } })
  const clienteB = await prisma.cliente.create({ data: { empresaId: empresaB.id, nombre: 'Cliente B', tipoDocumento: 'NIT', documento: `B${suffix}` } })

  const campaignA = await prisma.marketingCampaign.create({ data: { empresaId: empresaA.id, name: 'Campaña A', channel: 'WHATSAPP', createdById: userA.id } })
  const campaignB = await prisma.marketingCampaign.create({ data: { empresaId: empresaB.id, name: 'Campaña B', channel: 'WHATSAPP', createdById: userB.id } })

  // Consentimiento solo para el contacto de A (para que sea elegible y el test no sea trivial).
  await setContactConsent({ client: prisma, empresaId: empresaA.id, contactId: contactA.id, channel: 'WHATSAPP', status: 'GRANTED', source: 'test' })
  await setContactConsent({ client: prisma, empresaId: empresaB.id, contactId: contactB.id, channel: 'WHATSAPP', status: 'GRANTED', source: 'test' })

  try {
    // 1. listado: A no debe ver la campaña de B
    const campaignsA = await listCampaigns(empresaA.id)
    assert(campaignsA.some((c) => c.id === campaignA.id), 'A debe ver su propia campaña')
    assert(!campaignsA.some((c) => c.id === campaignB.id), 'A NO debe ver la campaña de B en el listado')

    // 2. detalle por id: getCampaign(A, id de B) debe devolver null
    assert((await getCampaign(empresaA.id, campaignB.id)) === null, 'getCampaign(A, B.id) debe devolver null')

    // 3. patrón de las rutas: findFirst por id + empresaId
    assert((await prisma.crmContact.findFirst({ where: { id: contactB.id, empresaId: empresaA.id } })) === null, 'A no debe leer el contacto de B por id')
    assert((await prisma.cliente.findFirst({ where: { id: clienteB.id, empresaId: empresaA.id } })) === null, 'A no debe leer el cliente de B por id')

    // 4. vista previa de audiencia: A solo debe ver contactos de A
    const preview = await previewAudience({ client: prisma, empresaId: empresaA.id, accountId: null, channel: 'WHATSAPP', design: { kind: 'SESSION' }, filters: { mode: 'ALL' } })
    assert(preview.total === 1, `La audiencia de A debe contener solo 1 contacto (el de A), recibió ${preview.total}`)
    assert(!preview.eligibleSample.some((s) => s.contactId === contactB.id), 'La audiencia de A no debe incluir contactos de B')

    // 5. snapshot: la campaña de A solo materializa destinatarios de contactos de A
    const snapshot = await snapshotAudience({ client: prisma, empresaId: empresaA.id, campaignId: campaignA.id, accountId: null, channel: 'WHATSAPP', design: { kind: 'SESSION' }, filters: { mode: 'ALL' } })
    assert(snapshot.eligibleContacts === 1, `El snapshot de A debe tener 1 elegible, recibió ${snapshot.eligibleContacts}`)
    assert((await prisma.marketingCampaignRecipient.count({ where: { campaignId: campaignA.id, contactId: contactB.id } })) === 0, 'La campaña de A no debe generar destinatarios del contacto de B')

    console.log('OK multi-tenant-isolation')
  } finally {
    await prisma.marketingCampaignRecipient.deleteMany({ where: { campaignId: { in: [campaignA.id, campaignB.id] } } })
    await prisma.marketingCampaignAudience.deleteMany({ where: { campaignId: { in: [campaignA.id, campaignB.id] } } })
    await prisma.marketingCampaign.deleteMany({ where: { id: { in: [campaignA.id, campaignB.id] } } })
    await prisma.crmContactConsent.deleteMany({ where: { contactId: { in: [contactA.id, contactB.id] } } })
    await prisma.cliente.deleteMany({ where: { id: { in: [clienteA.id, clienteB.id] } } })
    await prisma.crmContact.deleteMany({ where: { id: { in: [contactA.id, contactB.id] } } })
    await prisma.user.deleteMany({ where: { id: { in: [userA.id, userB.id] } } })
    await prisma.empresa.deleteMany({ where: { id: { in: [empresaA.id, empresaB.id] } } })
    await prisma.$disconnect()
  }
}

main().catch((error) => {
  console.error('FAIL multi-tenant-isolation', error)
  process.exit(1)
})
