import { eq } from 'drizzle-orm'
import sharp from 'sharp'
import { afterEach, describe, expect, it } from 'vitest'

import { atualizarAvatar, lerPerfil } from '../src/lib/auth/conta'
import { criarBancoTeste, db, setBancoAtivo } from '../src/lib/db/client'
import { empresas, usuarios } from '../src/lib/db/schema'
import { processarAvatar } from '../src/lib/imagem/avatar'
import {
  atualizarLogo,
  SemPermissaoOrganizacao,
} from '../src/lib/organizacao/service'

const PNG_1X1 =
  'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII='

afterEach(() => setBancoAtivo(undefined))

async function cenario() {
  setBancoAtivo(await criarBancoTeste())
  const [empresa] = await db.insert(empresas).values({ nome: 'Empresa Avatar' }).returning()
  const [dono] = await db
    .insert(usuarios)
    .values({
      empresaId: empresa.id,
      email: 'dono@avatar.local',
      nome: 'Dono',
      papel: 'proprietario',
    })
    .returning()
  const [colaborador] = await db
    .insert(usuarios)
    .values({
      empresaId: empresa.id,
      email: 'colaborador@avatar.local',
      nome: 'Colaborador',
      papel: 'colaborador',
    })
    .returning()
  return { empresa, dono, colaborador }
}

describe('avatares', () => {
  it('normaliza a imagem para WebP 256x256', async () => {
    const avatar = await processarAvatar(PNG_1X1)
    expect(avatar.startsWith('data:image/webp;base64,')).toBe(true)
    const buffer = Buffer.from(avatar.split(',')[1], 'base64')
    const metadata = await sharp(buffer).metadata()
    expect(metadata.format).toBe('webp')
    expect(metadata.width).toBe(256)
    expect(metadata.height).toBe(256)
  })

  it('recusa conteúdo que não é imagem raster suportada', async () => {
    await expect(processarAvatar('data:image/svg+xml;base64,PHN2Zy8+')).rejects.toThrow()
  })

  it('salva o avatar no perfil e devolve na leitura', async () => {
    const { dono } = await cenario()
    const avatarUrl = await atualizarAvatar(dono.id, PNG_1X1)

    expect(avatarUrl.startsWith('data:image/webp;base64,')).toBe(true)
    const [atualizado] = await db.select().from(usuarios).where(eq(usuarios.id, dono.id))
    expect(atualizado.avatarUrl).toBe(avatarUrl)

    const perfil = await lerPerfil(dono.id)
    expect(perfil?.avatarUrl).toBe(avatarUrl)
    expect(perfil?.logoUrl).toBeNull()
  })

  it('permite logo só para proprietário ou administrador', async () => {
    const { empresa, dono, colaborador } = await cenario()

    await expect(
      atualizarLogo(empresa.id, colaborador.id, PNG_1X1),
    ).rejects.toBeInstanceOf(SemPermissaoOrganizacao)

    const logoUrl = await atualizarLogo(empresa.id, dono.id, PNG_1X1)
    expect(logoUrl.startsWith('data:image/webp;base64,')).toBe(true)
    const [atualizada] = await db.select().from(empresas).where(eq(empresas.id, empresa.id))
    expect(atualizada.logoUrl).toBe(logoUrl)
  })
})
