# Contrato estrito de login e documentação de segurança

**Data:** 30/11/2026

## Contexto

A validação da senha já ocorre no servidor com Argon2, e o gate de sessão verifica o vínculo atual entre o usuário e sua empresa. O comportamento padrão de objetos Zod, porém, remove propriedades desconhecidas sem necessariamente rejeitar o pedido. Para o endpoint de login, rejeitar campos extras deixa o contrato explícito e reduz a superfície para mass assignment futuro.

## Mudança

- Tornar o schema do login estrito com `.strict()`.
- Rejeitar pedidos que incluam campos de autoridade enviados pelo cliente, mesmo quando a senha está correta: `senhaValida`, `isAdmin`, `role`, `empresaId`, `usuarioId`, `plano`, ou equivalentes.
- Manter a comparação Argon2 da senha real no servidor como condição para emitir a sessão.
- Atualizar a Política de Privacidade, o ROPA, o plano de incidente e a data de vigência.

## Testes

- Senha incorreta acompanhada de flags falsas não gera cookie de sessão.
- Mesmo com senha correta, campos extras são rejeitados com HTTP 400 e nenhum cookie é emitido.
- Os testes existentes continuam cobrindo Argon2, tenant inconsistente e acesso direto à API.

## Limite

Isto não substitui autorização por recurso nem um pentest. A interface continua sendo não confiável, e cada endpoint protegido precisa validar sessão, tenant e propriedade do recurso no servidor.
