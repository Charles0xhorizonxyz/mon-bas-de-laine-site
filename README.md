# Mon bas de laine

**https://monbasdelaine.org** : que valent mes cotisations de retraite ?

Un outil pour savoir ce que valent vos cotisations au Régime de rentes du Québec en leur appliquant les rendements publiés du
fonds. C'est une estimation, pas un solde. Ce n'est pas un conseil financier. Le site est indépendant : il n'est affilié ni à
Retraite Québec ni à La Caisse. Une initiative de [0xhorizon](https://0xhorizon.xyz).

Tout se passe dans votre navigateur : votre relevé et vos revenus restent sur votre appareil. Ni compte, ni témoin (cookie), ni
statistiques.

## Vérifier

- Le calcul : `valeur.js`.
- Les taux, les plafonds et les rendements, chacun avec sa source : `donnees.js`. La page « En savoir plus » les présente.
- La lecture du relevé, sur l'appareil : `pdf.js` et `releve.js`.

Aucune dépendance, aucune étape de compilation : ce dépôt contient exactement les fichiers servis par le site. Pour l'ouvrir chez
vous, servez ce dossier avec n'importe quel serveur de fichiers local.

Taux et plafonds de 1966 à 2023 : Retraite Québec, Données Québec, licence CC BY 4.0.

---

In English: this repository holds exactly the files served at https://monbasdelaine.org, a tool that estimates what your Québec
Pension Plan contributions are worth at the fund's published returns. Everything runs on your device.
