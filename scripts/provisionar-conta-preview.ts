import { eq } from 'drizzle-orm'

import { hashSenha } from '../src/lib/auth/password'
import { db } from '../src/lib/db/client'
import { empresas, usuarios } from '../src/lib/db/schema'

async function main(): Promise<void> {
  // Explicit one-time opt-in, restricted to a Vercel Preview environment.
  if (
    process.env.VERCEL_ENV !== 'preview' ||
    process.env.PREVIEW_ACCOUNT_BOOTSTRAP !== 'true'
  ) {
    console.log('Preview account provisioning skipped.')
    process.exit(0)
  }

  const email = process.env.EMAIL_PERMITIDO?.trim().toLowerCase()
  const senha = process.env.PREVIEW_ACCOUNT_PASSWORD

  if (!email || !email.includes('@') || !senha || senha.length < 8) {
    throw new Error('Preview account environment is missing or invalid.')
  }

  // Do not run migrations here: the preview application role is deliberately
  // DML-only and cannot CREATE objects in the preview schema.
  const senhaHash = await hashSenha(senha)

  await db.transaction(async (tx) => {
    const [existente] = await tx
      .select({
        id: usuarios.id,
        nome: usuarios.nome,
        emailVerificadoEm: usuarios.emailVerificadoEm,
      })
      .from(usuarios)
      .where(eq(usuarios.email, email))
      .limit(1)

    if (existente) {
      await tx
        .update(usuarios)
        .set({
          senhaHash,
          emailVerificadoEm: existente.emailVerificadoEm ?? new Date(),
          nome: existente.nome ?? 'Laudo Rápido',
        })
        .where(eq(usuarios.id, existente.id))
      return
    }

    const [empresa] = await tx
      .insert(empresas)
      .values({ nome: 'Laudo Rápido - Preview' })
      .returning({ id: empresas.id })

    await tx.insert(usuarios).values({
      empresaId: empresa.id,
      email,
      senhaHash,
      nome: 'Laudo Rápido',
      emailVerificadoEm: new Date(),
    })
  })

  console.log('Preview review account provisioned successfully.')
  process.exit(0)
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'Unknown error'
  console.error('Preview account provisioning failed:', message)
  process.exit(1)
})
