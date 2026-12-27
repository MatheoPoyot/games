/** L'Intrus: pairs of close words ("A|B"). Either one can be the common word, so each pair plays two ways. */
const bank = `
# Fruits, légumes
Pomme|Poire, Citron|Pamplemousse, Orange|Mandarine, Fraise|Framboise, Pêche|Abricot, Pastèque|Melon, Cerise|Groseille, Myrtille|Mûre, Banane|Mangue, Ananas|Noix de coco
Kiwi|Fruit de la passion, Raisin|Prune, Figue|Datte, Grenade|Litchi, Carotte|Navet, Tomate|Poivron, Courgette|Concombre, Aubergine|Courge, Petit pois|Haricot vert, Lentille|Pois chiche
Chou-fleur|Brocoli, Épinard|Blette, Salade|Roquette, Oignon|Ail, Échalote|Ciboulette, Radis|Betterave, Pomme de terre|Patate douce, Champignon|Truffe, Asperge|Poireau, Artichaut|Avocat
Citrouille|Potiron, Piment|Gingembre, Persil|Basilic, Menthe|Thym, Olive|Cornichon, Noisette|Amande, Noix|Cacahuète, Pistache|Noix de cajou, Châtaigne|Marron glacé, Compote|Confiture
# Plats, produits salés
Pizza|Quiche, Hamburger|Hot-dog, Kebab|Tacos, Sandwich|Panini, Croque-monsieur|Toast, Frites|Chips, Purée|Gratin, Pâtes|Riz, Spaghetti|Nouilles, Lasagnes|Raviolis
Sushi|Maki, Couscous|Paella, Raclette|Fondue, Tartiflette|Gratin dauphinois, Soupe|Bouillon, Omelette|Œuf au plat, Œuf dur|Œuf à la coque, Steak|Escalope, Saucisse|Merguez, Jambon|Bacon
Poulet rôti|Dinde, Rillettes|Pâté, Saumon|Truite, Thon|Sardine, Crevette|Langoustine, Huître|Moule, Crabe|Homard, Camembert|Brie, Emmental|Comté, Mozzarella|Feta
Fromage râpé|Parmesan, Ketchup|Mayonnaise, Moutarde|Vinaigrette, Sel|Poivre, Huile|Vinaigre, Beurre|Margarine, Baguette|Pain de mie, Brioche|Pain au lait, Biscotte|Cracker, Curry|Paprika
Nem|Rouleau de printemps, Ratatouille|Tajine, Blanquette|Pot-au-feu, Brochette|Barbecue, Falafel|Boulette de viande, Houmous|Guacamole, Crêpe salée|Galette, Buffet|Pique-nique, Entrée|Apéritif, Choucroute|Cassoulet
# Sucré, boissons
Gâteau|Tarte, Crêpe|Gaufre, Pancake|Beignet, Croissant|Pain au chocolat, Éclair|Chou à la crème, Macaron|Meringue, Cookie|Sablé, Brownie|Fondant au chocolat, Muffin|Cupcake, Madeleine|Financier
Mille-feuille|Tarte aux pommes, Glace|Sorbet, Yaourt|Fromage blanc, Mousse au chocolat|Crème dessert, Flan|Crème brûlée, Tiramisu|Cheesecake, Bonbon|Sucette, Caramel|Nougat, Chewing-gum|Réglisse, Guimauve|Barbe à papa
Miel|Sirop d’érable, Pâte à tartiner|Beurre de cacahuète, Chocolat noir|Chocolat au lait, Céréales|Muesli, Bûche de Noël|Galette des rois, Pop-corn|Chouchou, Vanille|Cannelle, Chantilly|Crème fraîche, Pain d’épices|Spéculoos
Café|Thé, Chocolat chaud|Cappuccino, Tisane|Infusion glacée, Jus d’orange|Limonade, Smoothie|Milkshake, Eau plate|Eau gazeuse, Sirop|Jus de fruits, Lait|Lait d’amande, Soda|Thé glacé, Jus de pomme|Jus de raisin
# Animaux
Chien|Loup, Chat|Tigre, Lion|Panthère, Guépard|Léopard, Cheval|Âne, Poney|Zèbre, Vache|Taureau, Mouton|Chèvre, Cochon|Sanglier, Poule|Dinde sauvage
Canard|Oie, Cygne|Flamant rose, Pigeon|Tourterelle, Moineau|Mésange, Corbeau|Pie, Aigle|Faucon, Hibou|Chouette, Perroquet|Perruche, Autruche|Émeu, Paon|Faisan
Pingouin|Manchot, Mouette|Goéland, Lapin|Lièvre, Souris|Rat, Hamster|Cochon d’Inde, Écureuil|Tamia, Hérisson|Porc-épic, Taupe|Blaireau, Renard|Coyote, Ours brun|Ours polaire
Panda|Koala, Singe|Gorille, Chimpanzé|Orang-outan, Éléphant|Rhinocéros, Hippopotame|Buffle, Girafe|Chameau, Lama|Alpaga, Kangourou|Wallaby, Cerf|Chevreuil, Renne|Élan
Grenouille|Crapaud, Lézard|Salamandre, Caméléon|Iguane, Serpent|Ver de terre, Vipère|Cobra, Crocodile|Alligator, Tortue|Escargot, Limace|Chenille, Dauphin|Orque, Baleine|Cachalot
Requin|Espadon, Phoque|Otarie, Pieuvre|Calamar, Méduse|Étoile de mer, Poisson rouge|Poisson-clown, Hippocampe|Corail, Abeille|Guêpe, Mouche|Moustique, Papillon|Libellule, Fourmi|Termite
Araignée|Scorpion, Coccinelle|Scarabée, Sauterelle|Grillon, Pou|Puce, Chauve-souris|Hirondelle, Castor|Loutre, Vautour|Condor, Colibri|Martin-pêcheur, Bison|Yak, Paresseux|Marmotte
Chiot|Chaton, Poussin|Caneton, Veau|Agneau, Dinosaure|Mammouth, Hyène|Chacal, Raton laveur|Moufette, Anguille|Murène, Coq|Dindon, Fourmilier|Tatou, Mulet|Bouc
# Nature, météo, espace
Soleil|Lune, Étoile|Planète, Comète|Étoile filante, Galaxie|Univers, Mars|Jupiter, Pluie|Neige, Grêle|Verglas, Brouillard|Nuage, Orage|Tempête, Éclair d’orage|Tonnerre
Tornade|Ouragan, Vent|Courant d’air, Arc-en-ciel|Aurore boréale, Gel|Givre, Canicule|Sécheresse, Printemps|Automne, Été|Hiver, Aube|Crépuscule, Matin|Soir, Ombre|Obscurité
Mer|Océan, Lac|Étang, Rivière|Fleuve, Ruisseau|Torrent, Cascade|Geyser, Plage|Dune, Île|Presqu’île, Vague|Marée, Tsunami|Inondation, Falaise|Canyon
Montagne|Colline, Volcan|Glacier, Vallée|Plaine, Grotte|Tunnel, Désert|Savane, Forêt|Jungle, Parc|Jardin public, Prairie|Champ, Marais|Mangrove, Iceberg|Banquise
Arbre|Buisson, Chêne|Hêtre, Sapin|Pin, Palmier|Cocotier, Bambou|Roseau, Saule|Bouleau, Feuille|Pétale, Branche|Racine, Écorce|Tronc, Herbe|Mousse des bois
Rose|Tulipe, Marguerite|Pâquerette, Tournesol|Jonquille, Coquelicot|Pivoine, Lavande|Lilas, Orchidée|Lys, Muguet|Violette, Cactus|Aloès, Trèfle|Fougère, Ortie|Ronce
Sable|Gravier, Caillou|Rocher, Boue|Argile, Diamant|Rubis, Émeraude|Saphir, Or|Argent, Bronze|Cuivre, Fer|Acier, Séisme|Éruption, Feu de forêt|Feu de camp
# Maison, meubles
Maison|Appartement, Villa|Château, Cabane|Tente, Igloo|Tipi, Studio|Loft, Chalet|Refuge, Cave|Grenier, Garage|Abri de jardin, Balcon|Terrasse, Véranda|Serre
Cuisine|Salle à manger, Salon|Salle d’attente, Chambre|Dortoir, Salle de bain|Buanderie, Couloir|Entrée de maison, Escalier|Échelle, Ascenseur|Escalator, Porte|Portail, Fenêtre|Baie vitrée, Volet|Store
Mur|Clôture, Toit|Plafond, Sol|Tapis, Parquet|Carrelage, Cheminée|Poêle à bois, Radiateur|Chauffage d’appoint, Climatiseur|Ventilateur, Canapé|Fauteuil, Chaise|Tabouret, Banc|Transat
Table|Bureau, Table basse|Table de nuit, Lit|Hamac, Lit superposé|Lit de camp, Matelas|Futon, Oreiller|Coussin, Couette|Couverture, Drap|Nappe, Armoire|Commode, Étagère|Bibliothèque
Placard|Dressing, Tiroir|Boîte, Miroir|Vitre, Rideau|Paravent, Lampe|Lustre, Bougie|Lampe de poche, Ampoule|Néon, Interrupteur|Prise électrique, Sonnette|Interphone, Clé|Badge
Serrure|Cadenas, Poignée|Bouton de porte, Paillasson|Tapis de bain, Vase|Pot de fleurs, Cadre|Tableau, Horloge|Réveil, Montre|Chronomètre, Sablier|Minuteur, Calendrier|Agenda, Boîte aux lettres|Colis
Douche|Baignoire, Lavabo|Évier, Robinet|Tuyau d’arrosage, Toilettes|Urinoir, Papier toilette|Essuie-tout, Serviette de bain|Peignoir, Savon|Gel douche, Shampoing|Après-shampoing, Brosse à dents|Fil dentaire, Dentifrice|Bain de bouche
# Cuisine, électroménager
Fourchette|Cuillère, Couteau|Ciseaux, Assiette|Bol, Verre|Tasse, Gourde|Thermos, Bouteille|Carafe, Casserole|Poêle, Marmite|Cocotte-minute, Wok|Plancha, Four|Micro-ondes
Réfrigérateur|Congélateur, Lave-vaisselle|Lave-linge, Sèche-linge|Étendoir, Grille-pain|Gaufrier, Bouilloire|Cafetière, Mixeur|Robot de cuisine, Fouet|Spatule, Louche|Passoire, Râpe|Économe, Rouleau à pâtisserie|Planche à découper
Ouvre-boîte|Tire-bouchon, Décapsuleur|Casse-noix, Balance de cuisine|Verre doseur, Moule à gâteau|Plat à four, Papier aluminium|Film plastique, Éponge|Torchon, Tablier|Manique, Baguettes chinoises|Pique à brochette, Paille|Touillette, Glaçon|Bac à glace
Aspirateur|Balai, Serpillière|Chiffon, Pelle à poussière|Plumeau, Seau|Bassine, Poubelle|Corbeille à papier, Sac-poubelle|Sac de courses, Lessive|Adoucissant, Fer à repasser|Défroisseur, Pince à linge|Cintre, Liquide vaisselle|Eau de Javel
# Outils, bricolage, jardin
Marteau|Maillet, Tournevis|Clé à molette, Perceuse|Visseuse, Scie|Hache, Tronçonneuse|Taille-haie, Clou|Vis, Boulon|Écrou, Pince|Tenaille, Mètre ruban|Règle, Pinceau|Rouleau de peinture
Colle|Ruban adhésif, Ficelle|Corde, Chaîne|Câble, Pelle|Pioche, Râteau|Fourche, Arrosoir|Jet d’eau, Tondeuse à gazon|Débroussailleuse, Brouette|Chariot, Sécateur|Cisailles, Engrais|Compost
Épouvantail|Nain de jardin, Balançoire|Toboggan, Trampoline|Château gonflable, Bac à sable|Pataugeoire, Piscine|Jacuzzi, Barbecue électrique|Réchaud, Parasol|Tonnelle, Haie|Grillage, Potager|Verger, Graine|Bulbe
# Vêtements, accessoires
Pantalon|Jean, Short|Bermuda, Jupe|Robe, T-shirt|Débardeur, Chemise|Polo, Pull|Gilet, Sweat à capuche|Veste de survêtement, Manteau|Doudoune, Veste|Blouson, Imperméable|K-way
Costume|Smoking, Pyjama|Robe de chambre, Maillot de bain|Combinaison de plongée, Chaussette|Collant, Culotte|Caleçon, Salopette|Combinaison, Kimono|Toge, Cape|Poncho, Uniforme|Déguisement, Tutu|Justaucorps
Basket|Chaussure de ville, Botte|Bottine, Sandale|Tong, Pantoufle|Sabot, Talon aiguille|Ballerine, Chaussure de ski|Patin à glace, Chapeau|Casquette, Bonnet|Cagoule, Béret|Chapeau melon, Casque de moto|Casque de chantier
Écharpe|Foulard, Gant|Moufle, Cravate|Nœud papillon, Ceinture|Bretelles, Lunettes de vue|Lunettes de soleil, Lunettes de plongée|Masque de ski, Collier|Pendentif, Bracelet|Montre-bracelet, Bague|Alliance, Boucle d’oreille|Piercing
Couronne|Diadème, Sac à main|Sac à dos, Valise|Malle, Portefeuille|Porte-monnaie, Parapluie|Ombrelle, Canne|Béquille, Bouton|Fermeture éclair, Poche|Capuche, Laine|Coton, Cuir|Daim
Aiguille|Épingle, Fil|Lacet, Machine à coudre|Tricot, Rouge à lèvres|Vernis à ongles, Mascara|Fard à paupières, Parfum|Déodorant, Peigne|Brosse à cheveux, Sèche-cheveux|Lisseur, Rasoir|Pince à épiler, Perruque|Fausse barbe
Barrette|Élastique, Tresse|Queue-de-cheval, Chignon|Couettes, Moustache|Barbe, Frange|Mèche, Tatouage|Maquillage, Crème solaire|Crème hydratante, Coton-tige|Cure-dents, Mouchoir|Serviette en papier, Éventail|Mini-ventilateur
# Corps, santé
Main|Pied, Doigt|Orteil, Bras|Jambe, Coude|Genou, Épaule|Hanche, Poignet|Cheville, Œil|Oreille, Nez|Bouche, Cil|Sourcil, Dent|Ongle
Joue|Menton, Front|Nuque, Ventre|Dos, Cœur|Poumon, Cerveau|Estomac, Os|Muscle, Sang|Sueur, Larme|Salive, Peau|Cheveu, Langue|Lèvre
Rhume|Grippe, Toux|Éternuement, Fièvre|Frisson, Mal de tête|Mal de dents, Bleu|Cicatrice, Ampoule au pied|Piqûre d’insecte, Pansement|Bandage, Plâtre|Attelle, Vaccin|Prise de sang, Médicament|Vitamine
Sirop pour la toux|Pastille, Thermomètre|Tensiomètre, Stéthoscope|Loupe, Fauteuil roulant|Déambulateur, Hôpital|Clinique, Médecin|Infirmier, Dentiste|Orthodontiste, Pharmacie|Parapharmacie, Ambulance|Camion de pompiers, Kinésithérapeute|Masseur
Bâillement|Ronflement, Hoquet|Rot, Rire|Sourire, Pleurs|Cri, Chatouille|Gratouille, Bisou|Câlin, Clin d’œil|Grimace, Rêve|Cauchemar, Sieste|Grasse matinée, Insomnie|Somnambulisme
# Métiers
Boulanger|Pâtissier, Boucher|Poissonnier, Cuisinier|Serveur, Fromager|Épicier, Fleuriste|Jardinier, Agriculteur|Éleveur, Berger|Cow-boy, Pêcheur|Marin, Vigneron|Apiculteur, Traiteur|Pizzaïolo
Maçon|Carreleur, Plombier|Électricien, Menuisier|Ébéniste, Architecte|Ingénieur, Peintre en bâtiment|Décorateur, Mécanicien|Garagiste, Serrurier|Vitrier, Couvreur|Ramoneur, Déménageur|Livreur, Facteur|Coursier
Policier|Gendarme, Pompier|Secouriste, Soldat|Garde du corps, Espion|Détective, Avocat au tribunal|Juge, Notaire|Huissier, Banquier|Comptable, Assureur|Agent immobilier, Vendeur|Caissier, Secrétaire|Standardiste
Professeur|Instituteur, Directeur|Maire, Élève|Étudiant, Bibliothécaire|Libraire, Journaliste|Écrivain, Photographe|Caméraman, Acteur|Mannequin, Chanteur|Rappeur, Danseur|Chorégraphe, Musicien|Chef d’orchestre
Peintre|Sculpteur, Dessinateur|Graphiste, Humoriste|Clown, Magicien|Jongleur, Acrobate|Dompteur, Réalisateur|Producteur, Animateur télé|Présentateur météo, DJ|Animateur radio, Styliste|Couturier, Coiffeur|Barbier
Esthéticienne|Maquilleur, Pilote d’avion|Astronaute, Hôtesse de l’air|Contrôleur de train, Chauffeur de taxi|Chauffeur de bus, Camionneur|Éboueur, Capitaine|Pirate, Chercheur|Inventeur, Chimiste|Pharmacien, Vétérinaire|Dresseur, Psychologue|Coach
Baby-sitter|Assistante maternelle, Concierge|Gardien d’immeuble, Agent d’entretien|Majordome, Arbitre|Entraîneur, Maître-nageur|Sauveteur en mer, Moniteur de ski|Guide de montagne, Informaticien|Pirate informatique, Traducteur|Interprète, Archéologue|Historien, Météorologue|Astronome
# Transports, rue
Voiture|Camionnette, Moto|Scooter, Vélo|Trottinette, Rollers|Skateboard, Bus|Tramway, Métro|Train, TGV|Avion, Hélicoptère|Drone, Montgolfière|Dirigeable, Fusée|Satellite
Camion|Tracteur, Taxi|Limousine, Caravane|Camping-car, Quad|Karting, Voiture de course|Voiture de collection, Tandem|Tricycle, Poussette|Landau, Traîneau|Luge, Calèche|Charrette, Gyropode|Monocycle
Bateau|Voilier, Barque|Canoë, Paquebot|Ferry, Sous-marin|Bathyscaphe, Pédalo|Planche à voile, Radeau|Bouée, Péniche|Gondole, Jet-ski|Ski nautique, Ancre|Gouvernail, Rame|Pagaie
Gare|Aéroport, Arrêt de bus|Quai de gare, Parking|Garage souterrain, Station-service|Borne de recharge, Autoroute|Route de campagne, Rue|Avenue, Trottoir|Piste cyclable, Pont|Passerelle, Rond-point|Carrefour, Péage|Douane
Feu rouge|Panneau stop, Passage piéton|Dos-d’âne, Embouteillage|File d’attente, Volant|Guidon, Frein|Accélérateur, Klaxon|Sirène, Roue|Pneu, Rétroviseur|Pare-brise, Coffre|Boîte à gants, Ceinture de sécurité|Siège auto
Permis de conduire|Carte d’identité, Passeport|Visa, Billet d’avion|Ticket de métro, GPS|Boussole, Carte routière|Plan de ville, Essence|Électricité, Panne|Accident, Amende|Contravention de stationnement, Auto-stop|Covoiturage, Lampadaire|Phare
# Lieux
École|Collège, Lycée|Université, Crèche|Centre de loisirs, Cantine|Cafétéria, Restaurant|Brasserie, Boulangerie|Pâtisserie, Supermarché|Épicerie, Marché|Brocante, Centre commercial|Grand magasin, Librairie|Papeterie
Banque|Bureau de poste, Mairie|Préfecture, Commissariat|Caserne, Prison|Cachot, Tribunal|Parlement, Église|Cathédrale, Temple|Pyramide, Cimetière|Catacombes, Musée|Galerie d’art, Théâtre|Opéra
Cinéma|Salle de concert, Cirque|Fête foraine, Zoo|Aquarium, Parc d’attractions|Parc aquatique, Stade|Gymnase, Salle de sport|Piscine municipale, Patinoire|Bowling, Karaoké|Discothèque, Casino|Salle d’arcade, Laser game|Paintball
Hôtel|Auberge de jeunesse, Camping|Colonie de vacances, Spa|Hammam, Ferme|Ranch, Moulin|Éolienne, Usine|Entrepôt, Bureau de travail|Espace de coworking, Laboratoire|Salle de classe, Chantier|Carrière, Port|Marina
Village|Hameau, Ville|Banlieue, Capitale d’un pays|Métropole, Tour|Gratte-ciel, Phare en mer|Tour de contrôle, Barrage|Digue, Fontaine|Puits, Statue|Buste, Place du village|Cour de récréation, Labyrinthe|Palais des glaces
# Pays, villes, monuments
France|Belgique, Espagne|Portugal, Italie|Grèce, Allemagne|Autriche, Angleterre|Irlande, Suède|Norvège, Danemark|Finlande, Suisse|Luxembourg, Pologne|Hongrie, Roumanie|Bulgarie
Maroc|Tunisie, Égypte|Algérie, Sénégal|Côte d’Ivoire, Kenya|Afrique du Sud, Chine|Japon, Corée du Sud|Vietnam, Inde|Népal, Thaïlande|Indonésie, Australie|Nouvelle-Zélande, Turquie|Liban
États-Unis|Canada, Mexique|Cuba, Brésil|Argentine, Pérou|Chili, Martinique|Guadeloupe, La Réunion|Tahiti, Corse|Sardaigne, Islande|Groenland, Pôle Nord|Pôle Sud, Europe|Asie
Paris|Londres, Marseille|Nice, Lyon|Bordeaux, Toulouse|Montpellier, Lille|Strasbourg, Nantes|Rennes, New York|Los Angeles, Rome|Venise, Madrid|Barcelone, Tokyo|Pékin
Tour Eiffel|Arc de Triomphe, Colisée|Acropole, Grande Muraille|Mur de Berlin, Statue de la Liberté|Christ rédempteur, Big Ben|Tour de Pise, Louvre|Château de Versailles, Alpes|Pyrénées, Himalaya|Everest, Sahara|Amazonie, Bretagne|Normandie
# Sports
Football|Rugby, Basket-ball|Handball, Volley-ball|Beach-volley, Tennis|Badminton, Ping-pong|Squash, Golf|Mini-golf, Baseball|Cricket, Hockey|Patinage artistique, Ski|Snowboard, Ski de fond|Raquettes à neige
Natation|Water-polo, Plongeon|Plongée sous-marine, Surf|Bodyboard, Kitesurf|Parapente, Voile|Aviron, Course à pied|Marche rapide, Marathon|Triathlon, Sprint|Relais, Saut en hauteur|Saut à la perche, Saut en longueur|Triple saut
Lancer de poids|Lancer du disque, Javelot|Tir à l’arc, Boxe|Karaté, Judo|Sumo, Escrime|Combat à l’épée, Gymnastique|Trapèze, Yoga|Pilates, Musculation|Haltérophilie, Escalade|Randonnée, Équitation|Polo à cheval
Cyclisme|VTT, Formule 1|Rallye, Pétanque|Quilles, Billard|Fléchettes, Danse classique|Hip-hop, Tango|Valse, Zumba|Aérobic, Saut à l’élastique|Parachute, Tyrolienne|Accrobranche, Pêche à la ligne|Chasse au trésor
Médaille|Coupe, Podium|Estrade, Maillot de foot|Dossard, Sifflet|Carton rouge, But|Panier de basket, Penalty|Coup franc, Raquette|Batte, Filet|Cage de but, Mi-temps|Prolongations, Supporter|Commentateur sportif
Jeux olympiques|Coupe du monde, Vestiaire|Tribune, Échauffement|Étirement, Pompe|Abdominal, Corde à sauter|Cerceau, Tapis de course|Vélo d’appartement, Protège-tibia|Genouillère, Crampons|Palmes, Tuba|Masque de plongée, Casque de vélo|Gilet de sauvetage
# Jeux, jouets, loisirs
Échecs|Dames, Dominos|Dés, Cartes à jouer|Tarot, Bataille|Bataille navale, Petits chevaux|Jeu de l’oie, Puzzle|Mots croisés, Mots mêlés|Sudoku, Pendu|Morpion, Pierre-feuille-ciseaux|Pile ou face, Loto|Bingo
Cache-cache|Chat perché, Marelle|Élastique de récré, Billes|Toupie, Yo-yo|Bilboquet, Cerf-volant|Avion en papier, Frisbee|Boomerang, Poupée|Peluche, Ours en peluche|Doudou, Petite voiture|Train électrique, Robot jouet|Figurine
Jeu de construction|Maquette, Pâte à modeler|Poterie, Coloriage|Peinture, Dessin|Bande dessinée, Origami|Papier mâché, Couture|Broderie, Jardinage|Bricolage, Photographie|Vidéo, Lecture|Écriture
Marionnette|Ventriloque, Mime|Imitation, Tour de magie|Illusion d’optique, Devinette|Charade, Blague|Farce, Escape game|Jeu de piste, Jeu de société|Jeu vidéo, Manette|Télécommande, Console|Ordinateur portable, Jeu de rôle|Théâtre d’improvisation
Collection de timbres|Collection de pièces, Bronzage|Farniente, Shopping|Lèche-vitrines, Quiz|Blind test, Tricotin|Scoubidou, Bulles de savon|Ballon de baudruche, Pistolet à eau|Bombe à eau, Boule de neige|Bonhomme de neige, Château de sable|Coquillage
# Musique, spectacle, écrans
Guitare|Violon, Piano|Orgue, Batterie|Djembé, Flûte|Clarinette, Trompette|Saxophone, Harpe|Lyre, Accordéon|Harmonica, Tambour|Tambourin, Ukulélé|Banjo, Violoncelle|Contrebasse
Triangle|Maracas, Xylophone|Carillon, Cornemuse|Cor de chasse, Micro|Mégaphone, Enceinte|Casque audio, Écouteurs|Bouchons d’oreilles, Vinyle|CD, Radio|Podcast, Rock|Métal, Jazz|Blues
Rap|Slam, Opéra chanté|Comédie musicale, Chorale|Orchestre, Concert|Festival, Chanson|Poème, Berceuse|Comptine, Refrain|Couplet, Hymne|Marche militaire, Playlist|Album
Film|Série, Dessin animé|Film d’animation, Comédie|Parodie, Film d’horreur|Thriller, Western|Film de pirates, Science-fiction|Fantastique, Documentaire|Reportage, Journal télévisé|Météo, Publicité|Bande-annonce, Sous-titres|Doublage
Télévision|Vidéoprojecteur, Écran|Tableau blanc, Générique|Making-of, Cascade de film|Effets spéciaux, Décor|Costume de scène, Applaudissements|Sifflets, Entracte|Pause pub, Scène de théâtre|Plateau télé, Autographe|Selfie, Tapis rouge|Défilé de mode
# Livres, école, bureau
Roman|Nouvelle, Conte|Légende, Fable|Mythe, Journal|Magazine, Dictionnaire|Encyclopédie, Livre|Cahier, Manuel scolaire|Livre de recettes, Journal intime|Autobiographie, Manga|Comics, Marque-page|Post-it
Stylo|Crayon, Feutre|Surligneur, Craie|Fusain, Gomme|Effaceur, Taille-crayon|Agrafeuse, Trombone|Punaise, Règle graduée|Équerre, Compas|Rapporteur, Cartable|Trousse, Classeur|Pochette
Calculatrice|Boulier, Feuille|Enveloppe, Carte postale|Lettre, Timbre|Tampon, Imprimante|Photocopieuse, Encre|Peinture à l’eau, Devoirs|Examen, Dictée|Récitation, Bulletin de notes|Diplôme, Récréation|Vacances
Mathématiques|Physique, Histoire|Géographie, Anglais|Espagnol, Biologie|Chimie, Philosophie|Littérature, Addition|Multiplication, Cercle|Ovale, Carré|Rectangle, Cube|Sphère, Centimètre|Kilomètre
Réunion|Entretien d’embauche, Patron|Collègue, Stage|Apprentissage, Salaire|Argent de poche, Retraite|Congé, Démission|Licenciement, Grève|Manifestation, CV|Lettre de motivation, Pause café|Pause déjeuner, Télétravail|Heures supplémentaires
# Techno, communication
Téléphone|Tablette, Ordinateur|Télévision connectée, Clavier|Souris d’ordinateur, Clé USB|Disque dur, Chargeur|Batterie externe, Câble électrique|Rallonge, Pile|Prise murale, Appareil photo|Caméra, Webcam|Caméra de surveillance, Montre connectée|Bracelet de sport
E-mail|SMS, Appel vidéo|Appel téléphonique, Message vocal|Répondeur, Emoji|GIF, Mot de passe|Code secret, Wifi|Bluetooth, Site internet|Application, Moteur de recherche|Encyclopédie en ligne, Réseau social|Forum, Abonné|Ami en ligne
Vidéo en direct|Story, Influenceur|Célébrité, Virus informatique|Spam, Mise à jour|Redémarrage, Téléchargement|Sauvegarde, Robot|Intelligence artificielle, Casque de réalité virtuelle|Lunettes 3D, Hologramme|Projection, Talkie-walkie|Téléphone fixe, Cabine téléphonique|Photomaton
Code-barres|QR code, Carte bancaire|Chèque, Pièce de monnaie|Billet de banque, Tirelire|Coffre-fort, Distributeur de billets|Distributeur de boissons, Ticket de caisse|Facture, Soldes|Bon de réduction, Panier|Caddie, Enchères|Vide-grenier, Pourboire|Étrennes
# Fêtes, famille, vie sociale
Anniversaire|Mariage, Noël|Nouvel An, Halloween|Carnaval, Pâques|Chandeleur, Saint-Valentin|Fête des mères, Fiançailles|Lune de miel, Baptême|Baby shower, Crémaillère|Pendaison de tableaux, Fête nationale|Fête du village, Soirée pyjama|Boum
Cadeau|Surprise, Papier cadeau|Ruban, Guirlande|Boule de Noël, Confettis|Serpentins, Feu d’artifice|Pétard, Ballon|Lampion, Père Noël|Lutin, Lapin de Pâques|Petite souris, Citrouille d’Halloween|Lanterne, Calendrier de l’Avent|Compte à rebours
Père|Grand-père, Mère|Belle-mère, Frère|Cousin, Sœur|Meilleure amie, Oncle|Parrain, Bébé|Enfant, Adolescent|Adulte, Jumeau|Sosie, Voisin|Colocataire, Mari|Fiancé
Ami|Copain de classe, Correspondant|Ami d’enfance, Premier rendez-vous|Première rencontre, Rupture|Divorce, Coup de foudre|Crush, Lettre d’amour|Déclaration, Dispute|Débat, Secret|Mensonge, Rumeur|Ragot, Promesse|Pari
Invitation|Faire-part, Poignée de main|Tope-là, Bonjour|Au revoir, Merci|S’il te plaît, Excuse|Pardon, Compliment|Flatterie, Moquerie|Taquinerie, Surnom|Prénom, Discours|Toast porté, Photo de groupe|Photo de classe
# Émotions, qualités, idées
Joie|Bonheur, Tristesse|Mélancolie, Colère|Énervement, Peur|Stress, Jalousie|Envie, Honte|Timidité, Surprise totale|Choc, Ennui|Fatigue, Amour|Amitié, Fierté|Orgueil
Courage|Audace, Patience|Calme, Paresse|Lenteur, Gourmandise|Appétit, Curiosité|Indiscrétion, Générosité|Gentillesse, Avarice|Économie, Intelligence|Sagesse, Humour|Ironie, Chance|Hasard
Souvenir|Nostalgie, Oubli|Distraction, Espoir|Vœu, Doute|Hésitation, Liberté|Indépendance, Justice|Vengeance, Guerre|Bagarre, Paix|Silence, Victoire|Réussite, Défaite|Échec
Passé|Futur, Jeunesse|Enfance, Vie|Destin, Seconde|Minute, Semaine|Mois, Siècle|Millénaire, Retard|Absence, Début|Fin, Vitesse|Accélération, Bruit|Musique
Rouge|Rose vif, Bleu ciel|Turquoise, Vert|Kaki, Jaune|Doré, Noir|Gris foncé, Blanc|Beige, Marron|Bordeaux, Rayures|Carreaux, Pois|Fleurs, Fluo|Paillettes
# Imaginaire, histoire
Fantôme|Zombie, Vampire|Loup-garou, Sorcière|Fée, Magicien de conte|Alchimiste, Dragon|Dinosaure volant, Licorne|Cheval ailé, Sirène des mers|Triton, Ogre|Géant, Elfe|Nain de légende, Troll|Gobelin
Monstre|Extraterrestre, Soucoupe volante|Vaisseau spatial, Super-héros|Justicier masqué, Princesse|Reine, Prince|Chevalier, Roi|Empereur, Baguette magique|Sceptre, Potion|Poison, Boule de cristal|Cartes de voyance, Tapis volant|Balai de sorcière
Génie de la lampe|Marraine la bonne fée, Trésor|Butin, Carte au trésor|Parchemin, Malédiction|Sortilège, Invisibilité|Télépathie, Voyage dans le temps|Téléportation, Machine à remonter le temps|Portail magique, Ange|Démon, Paradis|Oasis, Momie|Squelette
Château fort|Donjon, Pont-levis|Douves, Armure|Bouclier, Épée|Sabre, Arc|Arbalète, Lance|Harpon, Catapulte|Canon, Tournoi|Duel, Samouraï|Ninja, Viking|Gladiateur
Pharaon|Sultan, Homme de Cro-Magnon|Homme de Néandertal, Gaulois|Romain, Mousquetaire|Garde royal, Révolution|Coup d’État, Moyen Âge|Renaissance, Préhistoire|Antiquité, Hiéroglyphe|Alphabet, Machine à écrire|Plume d’oie, Bateau pirate|Navire de guerre
# Actions, situations
Marcher|Courir, Sauter|Bondir, Nager|Flotter, Voler dans les airs|Planer, Grimper|Escalader, Tomber|Glisser, Danser|Se trémousser, Chanter|Siffler, Crier|Hurler, Chuchoter|Murmurer
Manger|Grignoter, Boire|Siroter, Mâcher|Croquer, Cuisiner|Réchauffer, Dormir|Somnoler, Se réveiller|Se lever, Se doucher|Prendre un bain, Se coiffer|Se maquiller, S’habiller|Se déguiser, Lire|Feuilleter
Écrire|Recopier, Dessiner|Gribouiller, Compter|Mesurer, Regarder|Observer, Écouter|Espionner, Toucher|Caresser, Pousser|Tirer, Porter|Soulever, Lancer|Jeter, Attraper|Ramasser
Cacher|Perdre, Chercher|Fouiller, Casser|Déchirer, Réparer|Recoller, Nettoyer|Ranger, Balayer|Épousseter, Construire|Assembler, Acheter|Louer, Vendre|Échanger, Offrir|Prêter
Pleurer|Bouder, Rougir|Transpirer, Trembler|Grelotter, Souffler|Soupirer, Tricher|Mentir, Gagner|Tirer au sort, Négocier|Convaincre, Voyager|Déménager, Attendre|Patienter, Rêvasser|Méditer
Faire la vaisselle|Faire la lessive, Passer le balai|Passer l’aspirateur, Faire du babysitting|Garder un chien, Rater son bus|Rater son réveil, Perdre ses clés|Perdre son téléphone, Tomber en panne|Se perdre en route, Faire la queue|Attendre l’ascenseur, Casser un verre|Renverser un verre, Oublier un anniversaire|Oublier un rendez-vous, Avoir le fou rire|Avoir le trac
Se tromper de numéro|Se tromper de prénom, Marcher sur un jouet|Se cogner l’orteil, Faire une valise|Faire les courses, Prendre un coup de soleil|Attraper froid, Souffler ses bougies|Ouvrir ses cadeaux, Monter un meuble|Repeindre un mur, Chanter sous la douche|Danser dans sa chambre, Parler en dormant|Parler tout seul, Avoir faim|Avoir soif, Avoir le vertige|Avoir le mal de mer
`

export default bank
  .split('\n')
  .filter((l) => l && !l.startsWith('#'))
  .flatMap((l) => l.split(', '))
