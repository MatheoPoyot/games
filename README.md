# Games

**Jeux d’ambiance pour soirées entre potes, sur un seul téléphone ou chacun le sien.**
En ligne sur [games.matheopoyot.fr](https://games.matheopoyot.fr).

![Aperçu : l’onglet Jouer en clair et en sombre, une salle en ligne, une manche de Télépathie et l’écran de victoire](docs/apercu.png)

## Points marquants

- **Un seul moteur pour deux modes.** Chaque jeu est un reducer pur, partagé entre le client et le serveur. Sur un seul téléphone, il tourne dans le navigateur (hors ligne) ; en ligne, le serveur fait autorité.
- **Aucun secret ne fuit.** Le serveur n’envoie à chaque joueur que ce qu’il a le droit de voir (`redact` : réponses cachées, rôle secret, question du juge).
- **Temps réel robuste.** Socket.IO, reconnexion par jeton après une mise en veille, parties sauvegardées dans PostgreSQL et restaurées après un redémarrage, minuteries secrètes déclenchées côté serveur (La Bombe).
- **Sécurité.** Audit puis durcissement : limites par adresse IP, validation de toutes les entrées, CSP et en-têtes de sécurité, photos de profil vérifiées.
- **Contenu.** Environ 3 900 questions et mots écrites pour l’occasion, tirées sans répétition dans la soirée, avec des packs perso partageables par code.
- **Illustrations 3D maison.** Objets et cartes du Loup-Garou modélisés et rendus par script dans Blender ([`assets/tiles/tiles.py`](assets/tiles/tiles.py), [`assets/loup/cards.py`](assets/loup/cards.py)).
- **Interface mobile first, et ordinateur.** Sur téléphone : onglets, carrousel animé avec Motion, onglet Jouer conçu pour tenir sur un écran sans défiler. Sur ordinateur : un tableau de bord sur un seul écran, et un « mode TV » qui agrandit les parties pour un écran partagé. Thèmes clair et sombre automatiques.
- **74 tests** (`node --test`) : un scénario par jeu, un bot qui vérifie qu’aucune partie ne reste bloquée, jusqu’à 30 joueurs, des tests de sécurité et des parties en ligne de bout en bout.

![Les illustrations 3D, une par jeu](docs/illustrations.png)

## Les jeux
16 jeux d’ambiance pour jouer entre potes, **sans alcool** (on compte des points, avec un classement sur toute la soirée). Deux façons de jouer :

- **Un seul téléphone** : on se le passe. Un écran « Passe le téléphone à… » cache les réponses secrètes, et l’app fonctionne hors ligne une fois chargée.
- **Chacun son téléphone** : l’hôte crée une salle, les autres la rejoignent avec un code à 4 lettres, un QR code ou un lien. Un joueur qui se reconnecte (écran en veille, réseau qui coupe) retrouve sa place, et une partie en cours survit à un redémarrage du serveur.

| Jeu | Principe | Joueurs |
|---|---|---|
| Le Marathon | Enchaîne des manches tirées au hasard dans les autres jeux | 3+ |
| Quitte ou Double | QCM de culture G : encaisser ou doubler la cagnotte (400 questions, 8 catégories, 3 niveaux) | 2+ |
| Classement Secret | Le juge classe les autres selon une question secrète, à vous de la deviner | 3+ |
| Le Procès | Vote pour l’accusé, 30 s de plaidoirie, verdict du jury | 3+ |
| La Roue | Roue personnalisable avec des poids, synchronisée sur tous les téléphones, enregistrable | 1+ |
| Pitch Raté | Pitchs de films volontairement nuls (écrits ou racontés avec une contrainte) | 3+ |
| La Jauge | Devine ce que les autres pensent de toi, de 0 à 100 | 3+ |
| Qui Me Connaît ? | Questions sur un pote : qui le connaît vraiment ? | 2+ |
| Le Bon Compte | Le nombre le plus proche de la bonne réponse (200 questions) | 2+ |
| Le Miroir | « Qui de nous… ? » : prédis combien de votes tu vas recevoir | 3+ |
| Pile Poil | Plus ou moins de 1 à 20, et l’Échelle (coopératif) | 2+ |
| Télépathie | Écris la même chose que les autres | 3+ |
| La Bombe | Dis un mot contenant la syllabe et passe la bombe avant qu’elle explose (mèche secrète, tic-tac) | 2+ |
| Le Petit Bac | Une lettre, des catégories ; en ligne, le premier qui a tout rempli crie « Stop ! » | 2+ |
| L’Intrus | Un mot commun, un intrus qui a un mot proche, des indices et un vote (plus de 1 200 paires de mots) | 3+ |
| Loup-Garou | 22 rôles en cartes 3D animées, narrateur automatique (voix) ou meneur humain, un seul téléphone possible | 4 à 30 |

Les questions déjà tirées ne reviennent pas avant que le paquet soit épuisé. Le bouton « Questions épicées » ajoute des questions plus gênantes, jamais explicites. Les **packs perso** (page « Mes questions perso ») ajoutent tes propres questions et se partagent avec un code de 6 caractères.

## Stack

React 19 + Vite + Tailwind v4 + shadcn/ui côté client. Node 24 + Express + Socket.IO côté serveur : le TypeScript est exécuté directement par Node, sans étape de build. PostgreSQL sert à sauvegarder les salles et à stocker les packs perso.

```
src/shared/   moteur de jeu commun au client et au serveur (règles + contenu)
src/server/   salles temps réel, sauvegarde Postgres, API des packs
src/client/   interface (écrans, composants, une UI par jeu)
test/         tests (node --test)
```

Les deux modes partagent le même moteur : chaque jeu est un « reducer » pur (`setup` / `act` / `pending`). Sur un seul téléphone, il tourne dans le navigateur. En ligne, le serveur fait autorité et n’envoie à chaque joueur que ce qu’il a le droit de voir (`redact`).

### Cartes 3D du Loup-Garou

Les 23 cartes (`public/loup/<rôle>.glb` + vignettes `.webp`) sont générées par script dans Blender 5.2 : [assets/loup/cards.py](assets/loup/cards.py), une fonction par rôle. Les `.glb` sont compressés en Draco ; le décodeur est servi par l’app depuis `public/draco/` (copié de `node_modules/three/examples/jsm/libs/draco/gltf/`, à recopier si on met three à jour).

## Développement

```bash
npm install
```

```bash
npm run dev
```

Ça lance le serveur sur le port 3000 et Vite sur http://localhost:5173. Si le port 3000 est déjà pris : `PORT=3001 npm run dev`. Sans `DATABASE_URL`, tout tourne en mémoire et les packs perso sont désactivés. Pour les avoir en local :

```bash
docker run -d --name games-db -e POSTGRES_PASSWORD=dev -p 5432:5432 postgres:17-alpine
```

```bash
DATABASE_URL=postgres://postgres:dev@localhost:5432/postgres npm run dev
```

Tests et vérification des types :

```bash
npm test
```

```bash
npm run typecheck
```

Pour tester le mode en ligne sur ton PC, ouvre plusieurs fenêtres de navigation privée : chacune est un joueur différent.

## Déploiement sur le VPS

**Ce qui tourne en production** : Node et PostgreSQL installés directement sur le VPS, sans Docker. L’app est un service systemd (`HOST=127.0.0.1`, `PORT=3010`, `DATABASE_URL` dans un `.env`), placée derrière nginx en HTTPS. Le client est compilé sur le PC, puis envoyé :

```bash
npm run build && tar czf - --exclude=node_modules --exclude=.env --exclude=./test --exclude=./.claude --exclude=./assets . | ssh <user>@<vps> 'rm -rf /var/www/games/dist /var/www/games/src && tar xzf - -C /var/www/games'
```

Puis, sur le VPS : `npm ci --omit=dev && sudo systemctl restart games`.

Une variante avec Docker est décrite ci-dessous.

```bash
cp .env.example .env
```

Change `POSTGRES_PASSWORD` dans `.env` (lettres et chiffres uniquement, par exemple `openssl rand -hex 24` : le mot de passe est placé dans une URL, où `@ : / # ? %` la casseraient), puis :

```bash
docker compose up -d --build
```

L’app écoute sur `127.0.0.1:3000` (modifiable avec `APP_PORT`). Mets un reverse proxy HTTPS devant. Le HTTPS est nécessaire pour garder l’écran allumé et pour le bouton Partager.

**Caddy** (HTTPS automatique) :

```
jeux.mon-domaine.fr {
  reverse_proxy 127.0.0.1:3000
}
```

**nginx** (n’oublie pas les en-têtes WebSocket) :

```nginx
location / {
  proxy_pass http://127.0.0.1:3000;
  proxy_http_version 1.1;
  proxy_set_header Upgrade $http_upgrade;
  proxy_set_header Connection "upgrade";
  proxy_set_header Host $host;
  proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
  proxy_read_timeout 1h;
}
```

L’app pose elle-même `Content-Security-Policy`, `X-Content-Type-Options`, `X-Frame-Options` et `Referrer-Policy`. Il reste à ajouter HSTS sur le reverse proxy, une fois le HTTPS vérifié :

- Caddy : `header Strict-Transport-Security "max-age=31536000"` dans le bloc du site ;
- nginx : `add_header Strict-Transport-Security "max-age=31536000" always;` dans le bloc `server`.

L’app limite déjà, par adresse IP, les créations de salles, les codes de salle erronés et les créations de packs. Elle lit l’adresse du client dans `X-Forwarded-For` en faisant confiance à **un seul** proxy : ne laisse pas le port 3000 joignable directement, et si tu ajoutes un CDN devant le reverse proxy, adapte `trust proxy` dans `src/server/index.ts` et `clientIp` dans `src/server/limit.ts`. Pour limiter aussi le nombre de connexions par adresse, nginx propose `limit_conn`.

**Sauvegarde.** Les packs perso sont la seule donnée durable. Une sauvegarde quotidienne par cron suffit :

```bash
docker compose exec -T db pg_dump -U games games | gzip > /var/backups/games-$(date +%F).sql.gz
```

Pour restaurer : `gunzip -c games-2026-01-31.sql.gz | docker compose exec -T db psql -U games games`.

Mise à jour :

```bash
git pull && docker compose up -d --build
```

Les parties en cours sont sauvegardées dans Postgres avant l’arrêt, puis restaurées au démarrage. Les salles inactives depuis 24 h sont supprimées ; celles où plus personne n’est connecté et où aucun point n’a été marqué le sont au bout d’une heure. Après une mise à jour qui change le format des parties (`VERSION` dans `src/server/rooms.ts`), les salles et les scores sont restaurés mais la partie en cours est arrêtée.

## Ajouter un jeu

1. `src/shared/games/mon-jeu.ts` : `setup`, `act`, `pending` (et `alarm` si le jeu a un compte à rebours secret, comme `bombe.ts`) (inspire-toi de `telepathie.ts`, le plus simple). Les secrets vont dans `hidden` (jamais envoyés) ou `private[joueur]` (envoyé à ce joueur seulement).
2. `src/client/games/mon-jeu.tsx` : l’interface, qui reçoit `s`, `me`, `can`, `act`…
3. Ajoute une ligne dans `src/shared/games/meta.ts` (nom, couleur, icône, règles, options), dans `src/shared/games/index.ts` et dans `src/client/games/index.ts`.
4. Ajoute un scénario dans `test/games.test.ts`. Le test « always reaches the end » couvre automatiquement les nouveaux jeux.

## Modifier les questions

Tout est dans `src/shared/content/` (un fichier par jeu, avec un tableau `soft` et un tableau `spicy`). `npm test` vérifie qu’il n’y a pas de doublons et que les volumes minimum sont atteints.
