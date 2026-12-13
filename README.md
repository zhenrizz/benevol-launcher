# Benevol — launcher de jogos

Launcher em tela cheia para teclado e controle. Encontra sozinho os jogos da **Steam, Epic e GOG**, e você pode adicionar qualquer `.exe`.

![Biblioteca](docs/biblioteca.jpg)

| Abertura | Configurações |
| --- | --- |
| ![Abertura](docs/abertura.jpg) | ![Configurações](docs/configuracoes.jpg) |

**Abrir:** atalho **Benevol** na Área de Trabalho/Menu Iniciar, ou `npm start` nesta pasta.

| Ação | Teclado | Controle |
|---|---|---|
| Navegar | Setas / WASD | Direcional / analógico |
| Jogar / selecionar | Enter / Espaço | A |
| Voltar / fechar | Esc / Backspace | B |
| Detalhes do jogo | I | X |
| Favoritar | F | Y |
| Trocar aba | Q / E (PgUp / PgDn) | LB / RB |
| Configurações | — | Start |
| Buscar | / ou Ctrl+F | — |
| Tela cheia | F11 | — |

- **Adicionar jogo:** Configurações → Adicionar jogo. Depois, em Detalhes (X), dá para **renomear** e **trocar a capa**.
- O tempo de jogo é contado para os jogos adicionados por você (inclusive GOG). Na Steam/Epic, quem conta é a própria loja.
- Configuração e estatísticas ficam em `%APPDATA%\Benevol\config.json`.
- `seed.json` define os jogos pré-cadastrados na primeira execução.

Arquivos: `main.js` (janela e inicialização dos jogos), `scanner.js` (detecção de bibliotecas), `renderer/` (interface), `dev-shot.js` (roteiro de screenshots de teste, só roda com `BENEVOL_SHOT=<pasta>`).
