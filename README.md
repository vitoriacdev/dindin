<p align="center">
  <img src="https://capsule-render.vercel.app/api?type=waving&color=0:0A0A0A,55:1A1A1A,100:B6F09C&height=200&section=header&text=DinDin&fontSize=52&fontColor=B6F09C&fontAlignY=40&desc=Controle%20financeiro%20pessoal%2C%20sem%20complica%C3%A7%C3%A3o&descSize=16&descAlignY=60&animation=fadeIn" alt="DinDin — Controle financeiro pessoal" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/HTML5-111111?style=for-the-badge&logo=html5&logoColor=B6F09C" alt="HTML5" />
  <img src="https://img.shields.io/badge/CSS3-111111?style=for-the-badge&logo=css3&logoColor=B6F09C" alt="CSS3" />
  <img src="https://img.shields.io/badge/JavaScript-111111?style=for-the-badge&logo=javascript&logoColor=B6F09C" alt="JavaScript" />
  <img src="https://img.shields.io/badge/Status-Em%20desenvolvimento-B6F09C?style=for-the-badge&logoColor=111111" alt="Em desenvolvimento" />
</p>

## Sobre o projeto

O **DinDin** é uma aplicação web de controle financeiro pessoal: entradas, gastos e contas a pagar organizados num painel do mês, com categorias coloridas e relatórios — sem planilha confusa e sem perder o vencimento de nenhuma conta.

Na primeira abertura, um questionário rápido pergunta seu nome e se você tem renda fixa. Se tiver, o salário já entra no saldo do mês e o app te saúda pelo nome: **“Olá, [seu nome]”**.

## O que ele já faz

- Painel do mês com saldo, entradas, gastos e total a pagar, com navegação entre meses
- Lançamento de entradas e gastos com descrição, valor, categoria e data
- Contas a pagar direto na tela, com selo de vencimento — ao marcar como paga, vira gasto automaticamente
- Índice lateral que abre e fecha: Pesquisar, Página inicial, Transações, Contas a pagar, Relatórios e Importações
- Cada categoria com sua cor, nos lançamentos e no gráfico de relatórios
- Busca, filtros por tipo/categoria, editar e excluir lançamentos
- Exportação em CSV e backup/restauração em arquivo
- Interface responsiva, em tema preto com verde-lima

## Tecnologias

- **HTML** — estrutura das telas
- **CSS** — visual, cores das categorias e responsividade
- **JavaScript puro** — lógica, cálculos, relatórios e persistência
- **localStorage** — dados salvos no navegador, sem servidor nesta fase

## Estrutura

```
dindin/
├── index.html
├── css/
│   └── style.css
└── js/
    └── script.js
```

## Fase atual e próximos passos

Versão básica de uso pessoal, com dados salvos no navegador — sem login e sem banco de dados ainda.

- [ ] Back-end em Java com Spring Boot
- [ ] Banco de dados (MySQL)
- [ ] Login com senha criptografada, para cada pessoa usar com seus dados separados
- [ ] Publicação com link próprio

## Autora

**Vitória Cavallaro** — [GitHub](https://github.com/vitoriacdev) · [LinkedIn](https://www.linkedin.com/in/vitoriacdev) · contatovitoriacavallaro@gmail.com
