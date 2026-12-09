import { despacharPendentes } from '../src/lib/email/despachar'

async function main() {
  const resultado = await despacharPendentes(50)
  console.log(JSON.stringify(resultado))
  process.exit(0)
}

main().catch((erro) => {
  console.error('Falha ao despachar e-mails:', erro instanceof Error ? erro.message : erro)
  process.exit(1)
})
