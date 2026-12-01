# Política de Privacidade — Vitrine

**Última atualização:** 01/12/2026

A Vitrine é uma extensão Firefox que reorganiza resultados do Google Shopping
de acordo com uma lista de lojas definida pelo próprio usuário.

## Dados coletados

A Vitrine **não coleta, não transmite, não vende e não compartilha dados
pessoais**. Não há conta, servidor, analytics, telemetria, rastreamento ou API
externa.

## Dados armazenados localmente

A extensão guarda apenas:

- a lista de lojas prioritárias e seus apelidos/domínios;
- a ordem de prioridade;
- as preferências de ativação e modo de ordenação.

Esses dados ficam em `browser.storage.local`, dentro do perfil do Firefox do
usuário. Eles não saem do computador. Remover a extensão ou limpar os dados do
perfil elimina essas informações.

## Permissões

- `storage` — salvar as preferências localmente.
- `activeTab` — informar no popup se a aba atual é uma página do Google
  Shopping.
- Acesso de content script apenas a páginas do Google Shopping
  (`google.com`, `google.com.br` e `shopping.google.com`).

## Conteúdo das páginas

A extensão lê os nomes das lojas e os cartões de produto exibidos nas páginas
públicas do Google Shopping para fazer a reordenação. Esse conteúdo é
processado localmente e não é enviado para nenhum servidor.

## Contato

Bryan Rafael Bueno Ribeiro  
https://github.com/bryanrafaelbueno/vitrine/issues

## Código-fonte

O código completo está disponível em:

https://github.com/bryanrafaelbueno/vitrine
