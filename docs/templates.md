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

Every task was checked on 28 December 2026 against the page linked here, which was opened and read. A task that no page confirms is not proposed: the search for psyllids on the silk tree and
the dead wood of the fir were removed for that reason. When a page gives no month, the last column says so. The British and American pages speak of their own climate, and nothing was tried in a garden.

| Entry | Task | When | What the source says |
|---|---|---|---|
| Boiler | `boilerService` | every 1 year | [Ministry of ecology](https://www.ecologie.gouv.fr/politiques-publiques/entretien-inspection-systemes-chauffage-climatisation): **law** in France, by a professional, from 4 to 400 kW |
| Fireplace or wood stove | `sweep` | every 1 year | [Ministry of health](https://sante.gouv.fr/sante-et-environnement/batiments/article/intoxications-au-monoxyde-de-carbone): **law** in France, at least once a year. Local rules can ask for more: not checked |
| Heat pump or air conditioning | `heatPumpService` | every 2 year | [Ministry of ecology](https://www.ecologie.gouv.fr/politiques-publiques/entretien-inspection-systemes-chauffage-climatisation): **law** in France, by a professional, from 4 to 70 kW |
| Smoke detector | `smokeTest` | every 1 month | [Ministry of ecology](https://www.ecologie.gouv.fr/sites/default/files/documents/DGALN_CITIZENbrochure_incendie_web-1.pdf): test and dust it every month |
|  | `smokeReplace` | every 10 year | [Firefighters](https://www.pompiers.fr/detecteurs-fumee-daaf/): it lasts about 10 years |
| Mechanical ventilation | `ventOutlets` | every 3 month | [Hello Watt](https://www.hellowatt.fr/isolation/installation-ventilation-vmc/entretien) |
|  | `ventInlets` | every 6 month | [Hello Watt](https://www.hellowatt.fr/isolation/installation-ventilation-vmc/entretien) |
| Electric water heater | `safetyGroup` | every 1 month | [Thermor](https://www.thermor.fr/nos-conseils/comment-entretenir-un-chauffe-eau-electrique-thermor), a manufacturer: once or twice a month |
|  | `heaterDescale` | every 2 year | [Thermor](https://www.thermor.fr/nos-conseils/comment-entretenir-un-chauffe-eau-electrique-thermor), a manufacturer: every 2 to 3 years with hard water |
| Washing machine | `washerClean` | every 2 month | [Neff](https://www.neff-home.com/fr/promotions/les-bons-reflexes), a manufacturer |
|  | `washerDescale` | every 6 month | [Neff](https://www.neff-home.com/fr/promotions/les-bons-reflexes), a manufacturer |
| Dishwasher | `dishwasherClean` | every 6 month | [Miele](https://media.miele.com/ex/fr/autres/EXE6-GUIDE-A5-16P.pdf), a manufacturer: 2 to 3 times a year |
| Refrigerator | `fridgeClean` | every 1 month | [Neff](https://www.neff-home.com/fr/promotions/les-bons-reflexes), a manufacturer |
| Mower | `mower` | Nov to Dec | [Gardening Know How](https://www.gardeningknowhow.com/lawn-care/how-to-winterize-a-lawn-mower): fuel, oil, blade and cleaning, after the last cut of the year |
| Fir | `firWater` | Jun to Aug | [RHS](https://www.rhs.org.uk/plants/types/conifers/growing-guide): regular watering for two years, mostly in dry and hot spells. A conifer needs very little pruning, so none is proposed |
| Cypress hedge | `cypress` | Aug to Aug | [RHS](https://www.rhs.org.uk/plants/leylandii/pruning-guide): from April to the end of August, never in the old wood. The last month, because birds nest until then |
| Hedge | `hedge` | Aug to Sep | [RHS](https://www.rhs.org.uk/plants/types/hedges/pruning-hedges): late summer for holly or beech, early autumn for thuja, earlier for other conifers. Birds nest from March to August |
| Papyrus | `papyrusWater` | Jun to Aug | [Wisconsin](https://hort.extension.wisc.edu/articles/papyrus-cyperus-papyrus/): a plant of swamps, kept very moist. The months are those of the dry season |
|  | `papyrusCut` | Oct to Nov | [Wisconsin](https://hort.extension.wisc.edu/articles/papyrus-cyperus-papyrus/): cut the stems with brown heads; the rhizomes must not freeze, shelter it below 4 °C. [RHS](https://www.rhs.org.uk/plants/5206/cyperus-papyrus/details): not hardy (H1C) |
| Banana | `bananaProtect` | Nov to Dec | [RHS](https://www.rhs.org.uk/plants/articles/wisley/protecting-bananas-over-winter): after the first light frosts, before the hard ones |
|  | `bananaUnwrap` | Apr to May | [RHS](https://www.rhs.org.uk/garden-jobs/when-to-plant-out-tender-plants-avoiding-late-frosts): late April or early May |
| Feijoa | `feijoaHarvest` | Oct to Nov | [Florida](https://ask.ifas.ufl.edu/publication/HS1424/pdf): from September to November, depending on the variety |
|  | `feijoaMulch` | Nov to Nov | [NC State](https://plants.ces.ncsu.edu/plants/acca-sellowiana/): mulch protects the shallow roots. [RHS](https://www.rhs.org.uk/plants/banana/growing-guide): mulches are laid from November to February |
|  | `feijoaPrune` | May to May | [RHS](https://www.rhs.org.uk/plants/26630/acca-sellowiana/details): only what the winter damaged, in late spring |
| Catalpa | `catalpa` | Feb to Mar | [RHS](https://www.rhs.org.uk/plants/3201/catalpa-bignonioides/details): pruning group 1. [RHS](https://www.rhs.org.uk/plants/types/trees/trees-shrubs-light-pruning): that group is pruned lightly in late winter or early spring |
| Rose | `roses` | Feb to Mar | [RHS](https://www.rhs.org.uk/plants/roses/pruning-guide) |
|  | `rosesFeed` | Mar to Apr | [RHS](https://www.rhs.org.uk/plants/roses/growing-guide): in March or April, and again in the middle of the summer |
|  | `rosesDeadhead` | Jun to Sep | [RHS](https://www.rhs.org.uk/advice/profile?pID=129&cID=1106): as soon as the flowers fade. The months are those of the flowers |
| Crape myrtle | `crapeMyrtle` | Feb to Mar | [NC State](https://plants.ces.ncsu.edu/plants/lagerstroemia-indica/): late winter or spring, before the new growth |
| Palm | `palmCut` | Nov to Feb | [Royan](https://ville-royan.fr/documents/d/royan-1/papillon_palmivore-pdf): not from May to September. [INRAE](https://jardin-thuret.hub.inrae.fr/media/files/affiche-lutte-au-jardin-vt): the weevil flies from March to October |
|  | `palmPests` | every 1 month | [Royan](https://ville-royan.fr/documents/d/royan-1/papillon_palmivore-pdf) and [INRAE](https://jardin-thuret.hub.inrae.fr/media/files/affiche-lutte-au-jardin-vt). How often is a choice of ours |
| Silk tree | `silkPrune` | Mar to Mar | [RHS](https://www.rhs.org.uk/plants/26447/albizia-julibrissin/details): pruning group 1. [RHS](https://www.rhs.org.uk/plants/types/trees/trees-shrubs-light-pruning): lightly, in late winter or early spring |
| Maple | `maplePrune` | Nov to Dec | [RHS](https://www.rhs.org.uk/pruning/bleeding-from-cuts): a Japanese maple after its leaves fall and before January, or its sap bleeds. Snakebark maples are pruned in late summer |
|  | `mapleMulch` | Apr to Apr | [RHS](https://www.rhs.org.uk/plants/acer/japanese-maples/growing-guide): in spring |
| Oleander | `oleanderPrune` | Mar to Mar | [Gardening Know How](https://www.gardeningknowhow.com/ornamental/shrubs/oleander/pruning-oleander-shrubs.htm): late winter to early spring, not in autumn because of frost. [Consoglobe](https://www.consoglobe.com/taille-laurier-rose-cg) says October or November, for one in a pot that is taken indoors |
|  | `oleanderProtect` | Nov to Nov | [Gardening Know How](https://www.gardeningknowhow.com/ornamental/shrubs/oleander/oleander-winter-care.htm): mulch the roots in autumn, and cover the leaves when it freezes |
| Trumpet vine | `trumpetPrune` | Feb to Mar | [RHS](https://www.rhs.org.uk/plants/campsis/growing-guide): late winter |
|  | `trumpetSuckers` | May to Sep | [NC State](https://plants.ces.ncsu.edu/plants/campsis-radicans/): it suckers a lot, and mowing the suckers discourages them. The months are those of the growth |
| Four o'clock flower | `fourSow` | May to Jun | [Wisconsin](https://hort.extension.wisc.edu/articles/four-oclocks-mirabilis-jalapa/): outdoors once it no longer freezes. The seeds and the roots are toxic |
|  | `fourThin` | Jun to Jul | [Wisconsin](https://hort.extension.wisc.edu/articles/four-oclocks-mirabilis-jalapa/): 30 to 60 cm apart. The months follow the sowing |
|  | `fourMulch` | Nov to Nov | [RHS](https://www.rhs.org.uk/plants/11156/wd/details): dry mulch in winter |
| Apple or pear tree | `fruit` | Nov to Feb | [RHS](https://www.rhs.org.uk/fruit/apples/winter-pruning): from November to early March |
| Hydrangea | `hydrangeas` | Mar to Apr | [RHS](https://www.rhs.org.uk/plants/hydrangea/shrubby/growing-guide): middle of the spring for the common ones, early spring for the others |
| Lavender | `lavender` | Aug to Sep | [RHS](https://www.rhs.org.uk/plants/lavender/growing-guide): late summer, just after the flowers, never in the old wood |

## Adding some

To the guide: add an entry to `GUIDE`, with its name, the words it is found by and its tasks in every language in `app/js/i18n.js`, and one line
for each task above, with the page that was read. The tests refuse a task without its line, or with other dates. The id of an entry is saved in the data: never change it.

To the tasks of an area: add a list in `TEMPLATES` under the icon of the area, such as `pool`, then the names in every language in `app/js/i18n.js`. The app
proposes it to the areas that have this icon.
