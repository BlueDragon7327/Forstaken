<div align="center">
  <h1>Forstaken</h1>
  <p><strong>An unofficial, browser-based Stake-style practice simulation</strong></p>
  <p>🎮 Virtual balance only &nbsp; · &nbsp; 💻 Runs locally &nbsp; · &nbsp; 🚫 No real-money gambling</p>
</div>

---

> **Independent fan project:** Forstaken is not the real Stake website or service. It is not affiliated with, endorsed by, or operated by Stake, and it does not claim to be the real product. Stake names and marks belong to their respective owners.
>
> Every balance and bet in this project is fictional. There are no real deposits, withdrawals, payments, or payouts.

## What’s inside

- A Stake-inspired casino home page and Originals catalogue
- A virtual balance shared between local game pages
- Playable Dice, Limbo, Mines, Plinko, and Wheel simulations with configurable bets
- Search for games from the header or with **Ctrl+K**
- Locally stored balance and recent-game history

## Run locally

No package installation is needed. From the project folder, start a small local server:

```bash
python -m http.server 8000
```

Then open [http://localhost:8000](http://localhost:8000) and choose a game. To open a game directly, use a local server URL such as [http://localhost:8000/games/plinko.html](http://localhost:8000/games/plinko.html). Avoid opening the game files with a `file://` URL: browsers treat local files as separate security origins, which can trigger console warnings and interfere with shared storage and page navigation.

## Project map

| Path | Contents |
| --- | --- |
| `index.html` | Home page |
| `originals.html` | Full game catalogue |
| `games/` | Individual game pages |
| `style.css` | Shared interface styles |
| `dice.js`, `mines.js`, `wheel.js` | Game logic |
| `game-assets/` | Game artwork |

## Practice only

This project is intended for interface and gameplay practice with fake money. It is not a gambling service, and nothing here has real monetary value.
