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
| Trim the hedges | September to November | [OFB](https://www.ofb.gouv.fr/sites/default/files/Fichiers/Presse/CP_Taille-des-haies_24032023.pdf): not from mid-March to mid-August, when birds nest. The LPO advises waiting for the end of August |
| Prune the roses | February to March | [Gamma](https://www.gamma.be/fr/conseils-bricolage/a/calendrier-des-tailles) |
| Prune the apple and pear trees | December to February | [consoGlobe](https://www.consoglobe.com/jardin/calendrier/decembre): in winter, when it does not freeze |
| Prune the hydrangeas | March to April | [Gamma](https://www.gamma.be/fr/conseils-bricolage/a/calendrier-des-tailles). It depends on the variety |
| Prune the lavender | August to September | [Gamma](https://www.gamma.be/fr/conseils-bricolage/a/calendrier-des-tailles): after the flowers |
| Divide the perennials | September to October | [RHS](https://www.rhs.org.uk/advice/in-month/september/jobs), for September |
| Plant the spring bulbs | September to November | [RHS](https://www.rhs.org.uk/advice/in-month/september/jobs), for September |
| Protect the plants from frost | November | [Hubo](https://www.hubo.be/fr/aide-et-conseils/jardin/entretien-du-jardin/calendrier-du-jardin/entretien-du-jardin-novembre/): mid-November |
| Drain the outside tap | November | [Matmut](https://www.matmut.fr/assurance/habitation/conseils/se-premunir-contre-dommages-lies-gel): before the first frosts. The month is a choice of ours |

Without a source, from common practice: mowing and weeding every 2 weeks, mulching from May to June, checking the watering from April to
May, collecting the leaves from October to December, servicing the mower and cleaning the tools from December to February.

Mowing has no season: it can be put off until spring.

## Adding some

Add a list in `TEMPLATES` under the icon of the area, such as `pool`, then the names in every language in `app/js/i18n.js`. The app
proposes it to the areas that have this icon.
