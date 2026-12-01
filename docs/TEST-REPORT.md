# Relatório de testes — Vitrine 1.0.0

**Data:** 01/12/2026  
**Ambiente:** Windows 11, Firefox 161.0 (Release), Google Shopping pt-BR/gl=br  
**Página usada:** `https://www.google.com/search?q=notebook&tbm=shop&hl=pt-BR&gl=br`
(redireciona para `...&udm=28`)

## Resultado geral

| Camada | Comando | Resultado |
|---|---|---|
| Unitários + DOM | `npm test` | **16/16** |
| Validação do manifesto | `npm run lint` | **0 erros, 0 avisos** |
| Firefox real / Google Shopping | `python tools/e2e.py` | **41/41** |
| Persistência de configurações após reiniciar | teste auxiliar | **passou** |

O `web-ext lint` valida o Manifest V3, o ID Gecko, as permissões e a declaração
`data_collection_permissions: { required: ["none"] }`.

## Testes unitários e de DOM

Arquivos: `tests/classify.test.js`, `tests/ranking.test.js`,
`tests/extract.test.js`.

Cobertura:

- normalização de acentos, pontuação, `&` e domínios;
- Magalu, KaBuM!, Amazon Brasil, Dell, Positivo e VAIO;
- Mercado Livre, Shopee e Amazon Marketplace como marketplaces;
- `Amazon.com.br - Retail` ≠ `Amazon.com.br - Seller`;
- `Amazon` isolado permanece desconhecido;
- `Mercado Livre - Loja do Zé` permanece marketplace com vendedor não
  verificado;
- `Mercado Livre - Magalu` vira vendedor direto confiável;
- vendedor desconhecido permanece desconhecido;
- ordenação direta → marketplace → desconhecida;
- opção de desligar o agrupamento de marketplaces;
- cartões patrocinados mantêm o slot original;
- extração de cartões modernos `g-inner-card`;
- extração de cartões legados `pla-unit` com `data-dtld`;
- selos e restauração da ordem original;
- preservação de cartões desconhecidos no DOM.

## Testes de ponta a ponta no Firefox

Arquivo: `tools/e2e.py`. O teste instala o XPI temporariamente no perfil
existente, abre o Google Shopping real e valida o DOM. Ele não lê páginas
privadas, não exporta cookies e não envia dados.

### 1. Interface e lista padrão

- popup abre com 15 lojas;
- ordem padrão correta;
- modo automático, extensão ativa e "marketplaces depois das lojas diretas"
  marcados por padrão.

### 2. Extensão desativada

- o toggle desativa a extensão;
- nenhum selo é aplicado;
- a ordem original do Google é mantida;
- os cartões continuam presentes.

### 3. Extensão ativa

- página marcada como ativa;
- sem erro de reordenação;
- selos de prioridade aparecem;
- a ordem muda em relação ao Google;
- o primeiro grupo fica ordenado (direto → marketplace → desconhecido);
- o primeiro cartão é de loja priorizada;
- lojas desconhecidas continuam no DOM e visíveis.

### 4. Modo "ordem original"

- selos são removidos;
- a página deixa de ser marcada;
- a ordem exata do Google é restaurada;
- voltar para automático reaplica a ordenação.

### 5. Adicionar/remover loja

- uma loja desconhecida encontrada na página é adicionada pelo popup;
- a lista passa de 15 para 16;
- a loja aparece no fim da lista;
- nome duplicado é rejeitado;
- a loja adicionada recebe selo direto na página;
- a remoção volta a lista para 15.

### 6. Reordenar e restaurar

- botão ↑ move KaBuM! para o topo;
- a lista continua com 15 lojas;
- **Restaurar padrões** volta à lista original.

### 7. Filtros e carregamento dinâmico

- filtro "Novo" encontrado e acionado;
- a extensão não gera erro;
- resultados continuam após o filtro;
- reordenação continua ativa;
- rolagem contínua carrega/mantém grupos;
- todos os grupos carregados estão ordenados.

### 8. Outras páginas

- busca normal do Google (`/search?q=...`) não é alterada;
- `https://example.com/` não recebe selos nem scripts.

### 9. Persistência

- popup reabre com as 15 lojas padrão;
- modo automático persistiu;
- extensão continua ativa.

## Persistência após reiniciar o Firefox

Foi feito um teste separado: adicionar uma loja de teste, fechar o Firefox,
reabrir o perfil, reinstalar o XPI temporário e abrir o popup. A loja de teste
continuou presente. Depois o teste restaurou os padrões.

Isso confirma que **as preferências** ficam no perfil. A extensão em si, por
ser temporária, precisa ser recarregada após fechar o Firefox. Para instalação
permanente é necessário assinar o XPI na AMO.

## Observações e limitações dos testes

- Uma execução posterior, depois de várias rodadas automatizadas no mesmo IP,
  recebeu a página anti-bot `/sorry/index` do Google. Isso é uma proteção
  temporária de rede, não um erro da extensão; o teste **não contorna CAPTCHA**
  e o script agora termina com uma mensagem explícita nesse caso. A execução
  completa de 41 verificações foi registrada antes desse bloqueio temporário.
- O Google Shopping pode variar a ordem, os produtos e as lojas entre
  execuções. Os testes verificam invariantes (prioridade, presença, ausência de
  erro), não um produto específico.
- A primeira tentativa em um perfil de automação novo recebeu a página
  anti-bot do Google (`/sorry/index`). Por isso o E2E usa o perfil normal do
  Firefox, sempre em páginas públicas do Shopping. Nenhum CAPTCHA foi
  contornado.
- O Google Shopping não exibe o vendedor interno do marketplace no cartão de
  resultado; o teste valida que a extensão marca esse caso como **Marketplace**,
  não como loja confiável.
- Cartões patrocinados foram tratados no teste unitário; a execução real não
  apresentou cartões com rótulo "Patrocinado" na sessão capturada.
- A página de detalhe do produto (`/shopping/product/...`) não é reordenada.

