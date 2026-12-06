# SPEC — STL Instant Quote

> **Status:** Rascunho (aguardando `sdd-planner` e aprovação humana — Gate G1)

## 1. Por quê — Problema, Atores & Pressure-Test
- **Problema real (JTBD):** _[Qual dor concreta o usuário tem hoje e qual resultado precisa alcançar?]_
- **Evidência vs. Hipóteses:**
  - **Fatos observados:** _[O que já está comprovado]_
  - **Hipóteses a validar:** _[O que precisa ser testado com usuários reais]_
- **Atores:**
  - **Primário:** _[Quem usa no dia a dia]_
  - **Secundário / Operador / Admin:** _[Quem mantém ou opera]_
  - **Externos:** _[APIs, gateways, terceiros]_
- **Pressure-Test (Simplicidade & Critério de Parada):**
  - *Build vs. Buy vs. Simplify:* _[Por que construir em vez de usar ferramenta pronta?]_
  - *Versão 10× mais simples:* _[O que entrega 80% do valor com mínimo de código?]_
  - *Least Agency:* _[Tudo que pode ser código determinístico fica fora de LLM?]_
  - *Critério de pivô/abandono (Kill Criteria):* _[O que faria parar ou mudar de rumo?]_

## 2. O quê — MVP Vertical & Anti-Escopo
### MVP (Walking Skeleton — fatia ponta a ponta)
1. _[Fluxo principal 1]_
2. _[Fluxo principal 2]_

### Anti-Escopo Explícito (NÃO entra nesta versão)
- _[Ex.: login social, painel admin complexo, multi-tenancy, billing completo]_

## 3. Regras de Negócio, Glossário & Exceções
- **Glossário do domínio:** _[Termos, unidades, moedas/arredondamento, fuso horário]_
- **Regras obrigatórias:**
  - `RN-01`: _[Regra clara e testável]_
- **Fluxos de exceção:**
  - Entrada inválida: _[Comportamento esperado]_
  - Sem permissão / não autenticado: _[Comportamento esperado]_
  - Falha de serviço externo / offline / estado vazio: _[Comportamento esperado]_

## 4. Critérios de Aceite (Observáveis)
- [ ] `CA-01`: Dado _[pré-condição]_, quando _[ação]_, então _[resultado observável]_.
- [ ] `CA-02`: _[...]_

## 5. Requisitos Não-Funcionais Mensuráveis
- **Latência / Performance:** _[Alvo numérico ou N/A]_
- **Privacidade / LGPD / Segurança:** _[Dados pessoais coletados, retenção, perfil P0–P3]_
- **Acessibilidade / Compatibilidade:** _[WCAG 2.2 AA, viewports 320px–1440px, navegadores]_
- **Orçamento / Custos variáveis:** _[Teto mensal ou zero custo]_
- **Marketing / SEO (se público/comercial):** _[Referência a `.agents/product-marketing.md` quando ativo]_
