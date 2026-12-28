# Usual tasks

The app proposes a list of usual tasks, in `app/js/templates.js`. Once added, a task is like any other: its name, period and repetition
can be changed, and a later change of the list has no effect on it.

The periods are a starting point for a temperate climate, such as most of France. Months are whole: a source that says "mid-February to
mid-March" gives February to March. **The list has to be checked by the maintainer.**

## Garden

The periods come from summaries given by a search engine in December 2026: the pages below could not be opened. Which page says what
remains to be confirmed.

| Task | Proposed | Source |
|---|---|---|
| Scarify the lawn | March to April | [Truffaut](https://www.truffaut.com/scarifier-pelouse-quand-comment-pourquoi.html), [Hubo](https://www.hubo.be/fr/aide-et-conseils/jardin/entretien-du-jardin/scarifier/): after the frosts. September to October is also possible |
| Divide the perennials | September to October | [RHS](https://www.rhs.org.uk/advice/in-month/september/jobs), for September |
| Plant the spring bulbs | September to November | [RHS](https://www.rhs.org.uk/advice/in-month/september/jobs), for September |
| Protect the plants from frost | November | [Hubo](https://www.hubo.be/fr/aide-et-conseils/jardin/entretien-du-jardin/calendrier-du-jardin/entretien-du-jardin-novembre/): mid-November |
| Drain the outside tap | November | [Matmut](https://www.matmut.fr/assurance/habitation/conseils/se-premunir-contre-dommages-lies-gel): before the first frosts. The month is a choice of ours |

Without a source, from common practice: mowing and weeding every 2 weeks, mulching from May to June, checking the watering from April to
May, collecting the leaves from October to December, and cleaning the tools from December to February.

Mowing has no season: it can be put off until spring.

## Maintenance guide

The tasks of an appliance, a tree or a plant are in `app/js/guide.js`. The app proposes them when an item is added, from its name, or from the page of an item. The entry chosen
is [saved with the item](data-format.md#items). The plants are in open ground.

**No source was opened.** The advice comes from summaries given by a search engine in December 2026, as the pages could not be read from where the list was written. Each line has to
be checked by the maintainer, first those marked **law**.

| Entry | Proposed | Source |
|---|---|---|
| Boiler | Every year, **law** in France | [Service-Public](https://www.service-public.gouv.fr/particuliers/vosdroits/F20760) |
| Fireplace or wood stove | Every year, **law** in France. Some towns ask for two | [Service-Public](https://www.service-public.gouv.fr/particuliers/vosdroits/F32437) |
| Heat pump or air conditioning | Every 2 years, **law** in France from 4 to 70 kW | [Que Choisir](https://www.quechoisir.org/actualite-pompe-a-chaleur-l-entretien-devient-obligatoire-n82419). No official page was found |
| Smoke detector | Test every month, replace after 10 years | [Loire-Atlantique](https://www.loire-atlantique.gouv.fr/), [JDN](https://www.journaldunet.com/economie/immobilier/1539211-cd1-daaf-2025/) |
| Mechanical ventilation | Outlets every 3 months, inlets every 6 months | [Hello Watt](https://www.hellowatt.fr/isolation/installation-ventilation-vmc/entretien), [Quelle Énergie](https://www.quelleenergie.fr/economies-energie/ventilation-double-flux/entretien) |
| Electric water heater | Safety group every month, descaling every year with hard water | [Engie](https://particuliers.engie.fr/economies-energie/conseils-equipements-chauffage/conseils-chauffage/etapes-entretien-chauffe-eau.html), [Thermor](https://www.thermor.fr/nos-conseils/comment-entretenir-un-chauffe-eau-electrique-thermor) |
| Washing machine | Cleaning cycle every 2 months, descaling every 6 months | [Neff](https://www.neff-home.com/fr/promotions/les-bons-reflexes), a manufacturer |
| Dishwasher | Degreasing every 6 months | [Miele](https://media.miele.com/ex/fr/autres/EXE6-GUIDE-A5-16P.pdf), a manufacturer: 2 to 3 times a year |
| Refrigerator | Inside every month | [Neff](https://www.neff-home.com/fr/promotions/les-bons-reflexes), a manufacturer |
| Mower | December to February | Common practice |
| Fir | Plan the watering of a young one from April to May; dead wood every year | [Montpellier](https://montpellier.fr/sites/default/files/2024-12/Arrosage-de-la-jeune-plantation.pdf): watering from April to October |
| Cypress hedge | September | [Jardiner Malin](https://www.jardiner-malin.fr/fiche/cypres-de-leyland.html): end of August. Later here, because of the birds |
| Hedge | September to November | [OFB](https://www.ofb.gouv.fr/sites/default/files/Fichiers/Presse/CP_Taille-des-haies_24032023.pdf): not from mid-March to mid-August, when birds nest. The LPO advises waiting for the end of August |
| Papyrus | Wet soil from June to August; dry stems and mulch in November | [Jardiner Malin](https://www.jardiner-malin.fr/fiche/papyrus-cyperus.html). It advises shelter in winter: mulching one in open ground is a choice of ours |
| Banana | Protected in November to December, uncovered in March to April | [RHS](https://www.rhs.org.uk/plants/articles/wisley/protecting-bananas-over-winter), [Jardiner Malin](https://www.jardiner-malin.fr/fiche/hivernage-bananier-proteger-froid-hiver.html): after the first frosts |
| Feijoa | Harvest in October to November, mulch in November, thin in March to April | [Jardiner Malin](https://www.jardiner-malin.fr/fiche/feijoa.html): autumn and spring |
| Catalpa | February to March | [Gamma](https://www.gamma.be/fr/conseils-bricolage/a/tailler-catalpa), [Jardiner Malin](https://www.jardiner-malin.fr/fiche/catalpa.html): end of winter |
| Rose | Prune in February to March, feed in March, remove the faded flowers from June to September | [Gamma](https://www.gamma.be/fr/conseils-bricolage/a/calendrier-des-tailles), [Truffaut](https://www.truffaut.com/quand-tailler-rosiers.html) |
| Crape myrtle | February to March | [Truffaut](https://www.truffaut.com/lilas-des-indes-varietes-plantation-entretien.html) |
| Palm | Dry fronds from November to February, pests every month | [Royan](https://ville-royan.fr/documents/d/royan-1/papillon_palmivore-pdf), [INRAE](https://jardin-thuret.hub.inrae.fr/media/files/affiche-lutte-au-jardin-vt): not while the insects fly |
| Silk tree | Prune in March; look for psyllids from June to August | [Truffaut](https://www.truffaut.com/maladie-albizia.html), [Jardiner Malin](https://www.jardiner-malin.fr/fiche/albizia.html). The months of the psyllid are a choice of ours |
| Maple | Dead wood from November to February, mulch in April | [Jardiner Malin](https://www.jardiner-malin.fr/fiche/erable-japon.html): from November to March |
| Oleander | Prune in March, protect in November | [Consoglobe](https://www.consoglobe.com/taille-laurier-rose-cg) for March. [Hornbach](https://www.hornbach.ch/projets/tailler-des-lauriers-roses/) says November: later here, because of the frost |
| Trumpet vine | Prune in February to March, suckers from May to September | [Jardiner Malin](https://www.jardiner-malin.fr/fiche/bignone-campsis.html). The months of the suckers are a choice of ours |
| Four o'clock flower | Sow from April to June, extra seedlings from June to July, mulch in November | [Jardiner Malin](https://www.jardiner-malin.fr/fiche/belle-de-nuit.html), [RHS](https://www.rhs.org.uk/plants/11156/wd/details). The months of the seedlings are a choice of ours |
| Apple or pear tree | December to February | [consoGlobe](https://www.consoglobe.com/jardin/calendrier/decembre): in winter, when it does not freeze |
| Hydrangea | March to April | [Gamma](https://www.gamma.be/fr/conseils-bricolage/a/calendrier-des-tailles). It depends on the variety |
| Lavender | August to September | [Gamma](https://www.gamma.be/fr/conseils-bricolage/a/calendrier-des-tailles): after the flowers |

## Adding some

To the guide: add an entry to `GUIDE`, with its name, the words it is found by and its tasks in every language in `app/js/i18n.js`, and its source above. The id of an entry is saved
in the data: never change it.

To the tasks of an area: add a list in `TEMPLATES` under the icon of the area, such as `pool`, then the names in every language in `app/js/i18n.js`. The app
proposes it to the areas that have this icon.
