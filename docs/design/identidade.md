# Identidade visual e recursos de design

O zer0ne-wallet ajuda a decidir quanto gastar hoje e a enxergar o saldo ao longo do tempo. A interface dá destaque ao disponível de hoje, preserva os sinais de atenção e deixa a projeção acessível em poucos toques.

## Linguagem visual

A paleta usa violeta profundo para ações e destaque, superfícies claras com leve tom lilás e texto escuro; no modo escuro, usa superfícies em índigo e detalhes em lavanda. Os estados financeiros mantêm suas cores e também são descritos em texto. A tipografia Geist é usada para interface e valores, com algarismos tabulares para facilitar comparações. Cantos arredondados e espaços generosos tornam as áreas de toque mais claras. O tema escuro existente continua disponível através dos tokens do shadcn/ui.

Os componentes de `src/components/ui` compartilham os tokens semânticos de `src/app/globals.css`; novos componentes devem usar esses tokens em vez de cores fixas sempre que possível. Os controles devem ter rótulos, foco visível e funcionar por teclado. O movimento respeita a preferência por movimento reduzido.

## Curadoria

- [Frontend Design — Anthropic](https://github.com/anthropics/skills/tree/main/skills/frontend-design): direção visual, hierarquia, tipografia e crítica da interface.
- [Web Design Guidelines — Vercel](https://github.com/vercel-labs/agent-skills/tree/main/skills/web-design-guidelines): revisão de acessibilidade, formulários, responsividade e interação.
- [shadcn/ui](https://ui.shadcn.com/docs/components): componentes editáveis, com tokens compartilhados; o registro completo já estava instalado no projeto. A verificação `shadcn add --all --dry-run` também apontou duas diferenças locais em componentes existentes, mantidas para preservar o comportamento do projeto.
- [WCAG 2.2 — W3C](https://www.w3.org/TR/WCAG22/): referência para acessibilidade; a aplicação ainda precisa de auditoria completa e teste com tecnologias assistivas.

A aparência pode ser escolhida em Configurações. A preferência é salva no navegador deste dispositivo.
