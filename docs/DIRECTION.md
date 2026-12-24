# The Dark Side of Christmas — direction et storyboard

## L'idée
**Le sapin est vivant, et c'est un prédateur au chômage.** Sa cime se courbe comme la canne d'une
baudroie et laisse pendre l'étoile en guise d'appât. Il a deux yeux d'or entre les branches et une
gueule de lumière chaude bordée de stalactites : l'entrée de l'atelier. Tout ce qui attire à Noël
(la lumière, l'étoile, les cadeaux) est littéralement un leurre.

## Règles visuelles
1. **Froid = le monde, chaud = le piège.** Le bleu nuit occupe l'image ; l'or n'éclaire que ce qui veut t'attirer.
2. **Objets vrais, gens faux.** Accessoires scannés photoréalistes (Poly Haven, CC0), personnages caricaturaux
   sculptés par le code. Le contraste est le gag : un vrai poêle, un vrai carton, un lutin dedans.
3. **La neige unifie.** Un même shader dépose la neige sur tout ce qui regarde le ciel.
4. **Contre-jour lunaire**, remplissage froid, une seule source chaude par plan.
5. **Le verre est rare** : seulement ce qui se clique. Il réfracte l'image 3D pour de vrai (shader final), pas un simple flou CSS.
6. Titres en Grenze Gotisch (gothique lisible), texte en Alegreya Sans.

## Acte I — plans
| # | Plan | Caméra | Sens |
|---|---|---|---|
| 0 | Seuil | Sous-bois fixe, lueur au loin | On est tout petit |
| 1 | Traversée | Ras de neige, sinue entre lanternes et arbres tordus | Suivre la lumière, donc mordre à l'appât |
| 2 | Révélation | Contre-plongée qui monte jusqu'à la cime | L'échelle, puis l'étoile qui pend |
| 3 | Père Noël | Plan taille, léger travelling | Le patron est fatigué |
| 4 | Pignon | Recadrage à deux | La catastrophe interrompt la minimisation |
| 5 | « Ne le regarde pas dans les yeux » | Bascule vers le sapin : il ouvre les yeux | Chute du gag, bouton d'entrée |
| 6 | Exploration | Orbite libre, molette = hauteur | Cinq boules-mondes, secrets |
| 7 | Plongée | Travelling avant dans la gueule | Fin de l'acte I |

## Acte II — l'atelier
**L'atelier est l'estomac du sapin.** Les nervures sont des côtes, la sève bat comme un pouls, la chaudière digère.
Le visiteur est pris pour le plombier. Tout ce qu'il répare remet la digestion en marche.

| # | Plan | Sens |
|---|---|---|
| 0 | Large depuis l'entrée, puis montée | Une usine merveilleuse, une luette au plafond |
| 1 | Père Noël, rot de la chaudière | « Nous sommes à l'intérieur de l'arbre » |
| 2 | Pignon devant l'Emballeuse | La chaîne emballe les lutins, avec un beau nœud |
| 3 | Préavis à son bureau | La démission et le formulaire douze |
| 4 | Exploration : quatre pannes | Chaîne quatre, démission, vanne, contrôle qualité |
| 5 | Le levier, puis le silence | La première vraie peur : plus un bruit |
| 6 | Père Noël, puis la fosse | « Les cadeaux n'ont jamais été pour les enfants » |
| 7 | L'Emballeuse referme le papier sur la caméra | Le visiteur devient le colis |

Secret : la luette, tirée trois fois, donne le hoquet à tout l'atelier.

## Acte III — le tribunal
Dossiers en orbite, Vinaigrette procureure. Le visiteur juge trois dossiers, puis est jugé sur ce qu'il a vraiment fait aux actes I et II.

## Acte IV — la catastrophe
- **Piste** : traîneau gelé, thermomètre de patience du patron, tableau des départs. Trois rennes à remettre debout : Burnout (café), Syndic (un merci), Vertigo (une écharpe).
- **Colère** : le thermomètre éclate, l'avalanche dégèle le traîneau.
- **Vol** : le visiteur pilote au-dessus de la forêt de l'acte I et rattrape les cadeaux, passe devant la lune, puis le sapin avale tout.
- **Indice pour la fin** : le vol 1822, « un merci », jamais décollé.

## Acte V — la magie
- **Recrachés** : le sapin rend tout le monde, puis s'éteint. Il ne veut pas de cadeaux, il veut de l'attention.
- **Rallumer** : la main du visiteur peint la lumière sur les branches (`veil.ts`). 46 % : les boules flottent. 68 % : les cadeaux ressortent. Au clavier : quatre étages.
- **Le mot** : pardon, mange ou merci. Le sapin parle une seule fois : « De rien. »
- **Final** : la valse de l'acte I revient en ré majeur, une vague de lumière par mesure, calée sur l'horloge audio.
- **Ce qui reste** : message au prénom du visiteur, carte souvenir dessinée sur place, « Vive le vent » caché dans les boules (onze touches).
