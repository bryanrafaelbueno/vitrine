# Instalação da Vitrine no Firefox

A Vitrine é uma extensão WebExtensions (Manifest V3) para o Google Shopping
brasileiro. Ela não usa conta, servidor, API paga ou serviço externo.

> **Resumo:** o Firefox Release só instala permanentemente extensões assinadas
> pela Mozilla. A instalação usada neste projeto é **temporária** (via
> `about:debugging`) e permanece ativa enquanto o Firefox estiver aberto. As
> configurações ficam salvas no perfil e continuam após reiniciar. Para
> instalação permanente, assine o XPI na AMO — o processo está abaixo.

## 1. Instalação temporária (funciona sem assinatura)

Requisitos: Firefox 140+ no desktop, Node.js 22+ para gerar o pacote.

```bash
cd "D:\Projects\Vitrine"
npm install
npm run build
```

Isso gera:

```text
dist/vitrine-1.0.0.zip
dist/vitrine-1.0.0.xpi
```

No Firefox:

1. Abra `about:debugging#/runtime/this-firefox`.
2. Clique em **Carregar add-on temporário…**.
3. Selecione `dist/vitrine-1.0.0.xpi`.
4. Abra:
   `https://www.google.com/search?q=notebook&tbm=shop&hl=pt-BR&gl=br`
5. Confirme o selo verde **Priorizada** nos primeiros cartões e o selo âmbar
   **Marketplace** quando houver uma plataforma na lista.

Também é possível carregar a pasta `extension/` (selecione
`extension/manifest.json`).

### Reinstalar após fechar o Firefox

A extensão temporária é removida ao fechar o Firefox. Para reabrir o navegador
com ela carregada automaticamente, execute:

```bash
python tools/install_temp.py
```

ou dê dois cliques em:

```text
Abrir Firefox com Vitrine.bat
```

O script usa o perfil existente, instala o XPI temporariamente, abre o Google
Shopping e deixa a janela aberta. Ele requer Python e Selenium:

```bash
python -m pip install selenium
```

O geckodriver usado neste computador está em `tools/bin/` (o binário não é
versionado). Em outra máquina, baixe a versão compatível em
<https://github.com/mozilla/geckodriver/releases> e coloque em
`tools/bin/geckodriver.exe`.

## 2. Instalação permanente (assinatura oficial)

O Firefox Release não permite instalar XPI sem assinatura de forma permanente.
Não altere `xpinstall.signatures.required`, não use políticas empresariais para
burlar a assinatura e não instale a extensão por métodos que enfraqueçam a
segurança do navegador.

O caminho oficial é:

1. Crie uma conta em <https://addons.mozilla.org/>.
2. Gere as credenciais de API em
   <https://addons.mozilla.org/en-US/developers/addon/api/key/>.
3. Assine como **unlisted** (não listado):

   ```bash
   cd "D:\Projects\Vitrine"
   npx web-ext sign ^
     --source-dir extension ^
     --artifacts-dir dist ^
     --channel unlisted ^
     --api-key "SUA_API_KEY" ^
     --api-secret "SEU_API_SECRET"
   ```

   Em Linux/macOS, use `\` no lugar de `^`.

4. Baixe o `.xpi` assinado gerado em `dist/`.
5. No Firefox, abra `about:addons`, clique na engrenagem →
   **Instalar add-on de arquivo…** e escolha o XPI assinado.
6. Confirme em `about:addons` que a Vitrine aparece como instalada.

A assinatura exige uma conta Mozilla do proprietário do perfil. Nenhuma conta
foi criada automaticamente pelo projeto.

## 3. Verificação

- Abra o Google Shopping e pesquise `notebook`.
- A primeira fileira deve começar com lojas diretas da lista (por exemplo,
  Magalu, Amazon Brasil, KaBuM!).
- Lojas desconhecidas devem continuar na página, abaixo das priorizadas.
- Abra o popup da Vitrine no ícone da barra: ele deve mostrar 15 lojas padrão.
- Desligue o interruptor: a ordem original do Google deve voltar sem recarregar.
- Ligue novamente: a priorização deve voltar.
- Alterne para **Ordem original** e depois **Priorizar**: a ordem deve ser
  restaurada e reaplicada.

## 4. Configuração e armazenamento

As preferências ficam em `browser.storage.local` e não saem do perfil do
Firefox. O popup permite:

- ativar/desativar;
- escolher priorização ou ordem original;
- adicionar, remover, editar e reordenar lojas;
- definir prioridade numérica;
- restaurar a lista padrão.

Desinstalar a extensão remove o acesso, mas o Firefox pode manter os dados
locais até a limpeza do perfil. Para apagar tudo, remova a extensão em
`about:addons` e, se necessário, limpe os dados do site/extensão no perfil.

## 5. Limitações da instalação temporária

- Não sobrevive ao fechamento do Firefox.
- Pode exibir a barra “O Firefox está sendo controlado por software de
  automação” quando iniciada por `tools/install_temp.py`; ela pode ser fechada.
- Para uso diário permanente, assine a extensão na AMO.
- As configurações continuam salvas após reabrir e reinstalar o XPI temporário,
  desde que o mesmo perfil e o mesmo ID de extensão sejam usados.
