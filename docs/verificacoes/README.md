# Estado verificado do site

Registro do que já foi conferido com evidência (testes, build, navegador, análise de código),
para não repetir a mesma análise enquanto os arquivos envolvidos não mudarem.

## Regras

1. Só entra aqui como **verificado** o que tiver evidência reproduzível: comando + resultado,
   arquivo:linha ou screenshot/medição no navegador.
2. Cada nota lista os arquivos-chave e, quando forem poucos e estáveis, o hash SHA-256 no momento
   da verificação. Se algum desses arquivos mudar, a nota volta a **reverificar** antes de confiar
   nela.
3. O que foi apenas analisado sem evidência fica em **suspeito** ou **a fazer**, nunca em
   verificado.
4. O mapa geral fica em `graphify-out/` (gerado pela skill `graphify`, fora do git). Consulte
   com `graphify query`/`graphify explain` antes de reabrir uma área já mapeada.

## Notas

- `00-comandos-base.md` — suíte de testes, build e verificação local.
- Novas notas por área conforme forem verificadas (ex.: `home-publica.md`).

## Como calcular o hash de uma nota

```powershell
Get-FileHash 'caminho\arquivo' -Algorithm SHA256 | Select-Object -ExpandProperty Hash
```
