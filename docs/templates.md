# Maintenance guide and usual tasks

What the app proposes, when, and where it comes from. Two lists:

- the [maintenance guide](#maintenance-guide): what an appliance, a tree or a plant needs. Each task was checked against a page that was read;
- the [usual tasks](#garden) of a whole area, in `app/js/templates.js`, which are older and still have to be checked.

Once added, a task is like any other: its name, period and repetition can be changed, and a later change of these lists has no effect on it. The periods are a starting point for a temperate climate, such as
most of France. Months are whole: a source that says "mid-February to mid-March" gives February to March.

## Garden

The periods come from summaries given by a search engine in December 2026: the pages below could not be opened. Which page says what
remains to be confirmed. **This list has to be checked by the maintainer.**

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

The months are those proposed without a position. With one, the tasks that have a `frost` in `guide.js` [follow the frosts of the place](technical.md#climate-and-weather).

| Entry | Task | When | What the source says |
|---|---|---|---|
| Boiler | `boilerService` | every year | [Ministry of ecology](https://www.ecologie.gouv.fr/politiques-publiques/entretien-inspection-systemes-chauffage-climatisation): **law** in France, by a professional, from 4 to 400 kW |
| Fireplace or wood stove | `sweep` | every year | [Ministry of health](https://sante.gouv.fr/sante-et-environnement/batiments/article/intoxications-au-monoxyde-de-carbone): **law** in France, at least once a year. Local rules can ask for more: not checked |
| Heat pump or air conditioning | `heatPumpService` | every 2 years | [Ministry of ecology](https://www.ecologie.gouv.fr/politiques-publiques/entretien-inspection-systemes-chauffage-climatisation): **law** in France, by a professional, from 4 to 70 kW |
| Smoke detector | `smokeTest` | every month | [Ministry of ecology](https://www.ecologie.gouv.fr/sites/default/files/documents/DGALN_CITIZENbrochure_incendie_web-1.pdf): test and dust it every month |
|  | `smokeReplace` | every 10 years | [Firefighters](https://www.pompiers.fr/detecteurs-fumee-daaf/): it lasts about 10 years |
| Mechanical ventilation | `ventOutlets` | every 3 months | [Hello Watt](https://www.hellowatt.fr/isolation/installation-ventilation-vmc/entretien) |
|  | `ventInlets` | every 6 months | [Hello Watt](https://www.hellowatt.fr/isolation/installation-ventilation-vmc/entretien) |
| Electric water heater | `safetyGroup` | every month | [Thermor](https://www.thermor.fr/nos-conseils/comment-entretenir-un-chauffe-eau-electrique-thermor), a manufacturer: once or twice a month |
|  | `heaterDescale` | every 2 years | [Thermor](https://www.thermor.fr/nos-conseils/comment-entretenir-un-chauffe-eau-electrique-thermor), a manufacturer: every 2 to 3 years with hard water |
| Washing machine | `washerClean` | every 2 months | [Neff](https://www.neff-home.com/fr/promotions/les-bons-reflexes), a manufacturer |
|  | `washerDescale` | every 6 months | [Neff](https://www.neff-home.com/fr/promotions/les-bons-reflexes), a manufacturer |
| Dishwasher | `dishwasherClean` | every 6 months | [Miele](https://media.miele.com/ex/fr/autres/EXE6-GUIDE-A5-16P.pdf), a manufacturer: 2 to 3 times a year |
| Refrigerator | `fridgeClean` | every month | [Neff](https://www.neff-home.com/fr/promotions/les-bons-reflexes), a manufacturer |
| Toilet | `toiletDescale` | every 3 months | [Espace Aubade](https://www.espace-aubade.fr/blog/wc/comment-detartrer-les-wc.html), a chain of bathroom shops: vinegar about four times a year, a thorough cleaning every two months. [OPAL](https://www.opal02.com/wp-content/uploads/2021/07/OPAL_01_detartrer_mousseur_VF.pdf), a public landlord: bleach and vinegar are toxic together |
|  | `toiletBrush` | every 6 months | [Ideal Home](https://www.idealhome.co.uk/house-manual/cleaning/how-to-clean-a-toilet-brush): 4 to 6 months for a brush with bristles, about a year for a silicone one |
| Shower | `showerHead` | every month | [Mira](https://www.mirashowers.co.uk/blog/how-to/how-to-clean-a-shower), a manufacturer |
|  | `showerDrain` | every month | [Espace Aubade](https://www.espace-aubade.fr/blog/douche/comment-lutter-contre-les-mauvaises-odeurs-dans-les-canalisations-de-ma-douche.html), a chain of bathroom shops: once a month. [Mira](https://www.mirashowers.co.uk/blog/how-to/how-to-clean-a-shower), a manufacturer, says every week |
|  | `showerSealant` | every 5 years | [Espace Aubade](https://www.espace-aubade.fr/blog/baignoire/reussir-la-refection-des-joints-de-sa-baignoire.html), a chain of bathroom shops: at most five years for a silicone seal. The page is about the bath |
| Bath | `bathDrain` | every month | [Espace Aubade](https://www.espace-aubade.fr/blog/douche/comment-lutter-contre-les-mauvaises-odeurs-dans-les-canalisations-de-ma-douche.html), a chain of bathroom shops: once a month, for the bath as for the shower |
|  | `bathSealant` | every 5 years | [Espace Aubade](https://www.espace-aubade.fr/blog/baignoire/reussir-la-refection-des-joints-de-sa-baignoire.html), a chain of bathroom shops: at most five years |
| Washbasin | `basinTrap` | every year | [Espace Aubade](https://www.espace-aubade.fr/blog/salle-de-bains/pourquoi-ma-salle-de-bains-sent-mauvais-causes-et-solutions-courantes.html), a chain of bathroom shops: at least once a year |
| Toothbrush | `toothbrushReplace` | every 3 months | [Allo Docteurs](https://www.allodocteurs.fr/a-quelle-frequence-faut-il-changer-sa-brosse-a-dents-36738.html), a spokesman of the dentists: every three months, or as soon as it is worn. [UFSBD](https://www.ufsbd.fr/wp-content/uploads/2024/07/ufsbd-fiche-conseil-patient-Comment-brosser-les-dents-de-vos-enfants.pdf), their association, says the same for children |
| Bath towels | `towelsChange` | every week | [Allo Docteurs](https://www.allodocteurs.fr/a-quelle-frequence-faut-il-laver-ses-serviettes-de-bain-45691.html), with a dermatologist: once a week, twice for a fragile skin or eczema |
| Bed and mattress | `bedSheets` | every week | [Allo Docteurs](https://www.allodocteurs.fr/se-soigner-hygiene-a-quelle-frequence-faut-il-changer-ses-draps-31288.html), a hospital hygienist: about every week, every two weeks at most |
|  | `bedVacuum` | every month | [Allo Docteurs](https://www.allodocteurs.fr/se-soigner-hygiene-a-quelle-frequence-faut-il-changer-ses-draps-31288.html), a hospital hygienist |
|  | `bedProtector` | every 2 months | [Ideal Home](https://www.idealhome.co.uk/house-manual/cleaning/how-to-wash-a-mattress-protector): every one to two months |
|  | `bedPillows` | every 6 months | [Ideal Home](https://www.idealhome.co.uk/house-manual/cleaning/how-to-wash-pillows): every 3 to 6 months |
|  | `bedDuvet` | every 6 months | [Ideal Home](https://www.idealhome.co.uk/news/study-reveals-we-are-not-washing-bedding-enough-245706): every two to three months, or at least twice a year |
|  | `bedRotate` | every 6 months | [Ideal Home](https://www.idealhome.co.uk/care-and-cleaning/how-to-clean-a-mattress-170530): rotate it every 3 to 6 months, and only flip it if its maker says so |
| Kitchen sink | `sinkTrap` | every year | [Espace Aubade](https://www.espace-aubade.fr/blog/salle-de-bains/pourquoi-ma-salle-de-bains-sent-mauvais-causes-et-solutions-courantes.html), a chain of bathroom shops: at least once a year, for the washbasin or the sink |
| Tap | `tapAerator` | every 6 months | [OPAL](https://www.opal02.com/wp-content/uploads/2021/07/OPAL_01_detartrer_mousseur_VF.pdf), a public landlord: once or twice a year |
| Oven | `ovenClean` | every 3 months | [Miele](https://media.miele.com/ex/fr/autres/EXE6-GUIDE-A5-16P.pdf), a manufacturer: the pyrolytic cycle, 4 to 6 times a year. [Ideal Home](https://www.idealhome.co.uk/house-manual/cleaning/how-often-should-an-oven-be-cleaned): every two to three months for a family |
| Freezer | `freezerDefrost` | every year | [Siemens](https://www.siemens-home.bsh-group.com/fr/plus/bien-utiliser/bien-utiliser-votre-refrigerateur-congelateur-siemens), a manufacturer: at least once a year, and as soon as the frost is 2 to 3 mm thick. Not for a frost-free one |
| Tumble dryer | `dryerCondenser` | every 3 months | [Test-Achats](https://www.test-achats.be/electromenager/seche-linge/dossier/conseils-pour-un-bon-entretien), a consumer association: several times a year. [Siemens](https://www.siemens-home.bsh-group.com/fr/plus/bien-utiliser/bien-utiliser-votre-seche-linge-siemens), a manufacturer: after 5 to 7 uses, unless it cleans itself. How often is a choice of ours |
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
|  | `palmPests` | every month | [Royan](https://ville-royan.fr/documents/d/royan-1/papillon_palmivore-pdf) and [INRAE](https://jardin-thuret.hub.inrae.fr/media/files/affiche-lutte-au-jardin-vt). How often is a choice of ours |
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
| Pellet stove | `pelletService` | every year | [Ministry of health](https://sante.gouv.fr/sante-et-environnement/batiments/article/intoxications-au-monoxyde-de-carbone): **law** in France for every stove that burns something, by a professional |
| Gutters | `guttersClean` | every 6 months | [Quebec](https://www.quebec.ca/habitation-territoire/espace-partenaires-informations-habitation/expertise-technique-habitation/fiches-dinformation-technique/lentretien-et-le-nettoyage-des-gouttieres-un-mal-necessaire-partenaires-en-habitation): at least twice a year, in spring and autumn, more often under trees |
| Water softener | `softenerSalt` | every month | [Domomat](https://www.domomat.com/guides/chauffe-eau-traitement-eau/entretien-adoucisseur-d-eau), a shop: at least once a month |
|  | `softenerFilter` | every 6 months | [Domomat](https://www.domomat.com/guides/chauffe-eau-traitement-eau/entretien-adoucisseur-d-eau), a shop: every 6 months |
|  | `softenerService` | every year | [Domomat](https://www.domomat.com/guides/chauffe-eau-traitement-eau/entretien-adoucisseur-d-eau), a shop: at least once a year |
| Septic tank | `septicEmpty` | every 4 years | [Prefecture of Vaucluse](https://www.vaucluse.gouv.fr/Actions-de-l-Etat/Transition-ecologique-et-prevention-des-risques/Eau-et-milieux-aquatiques/Qualite-des-eaux-Pollution-Eaux-pluviales-et-assainissement-des-eaux-usees/Eaux-usees-Assainissement/Agrements-des-vidangeurs): **law** in France, at half of the useful volume, about every 4 years |
| Solar panels | `solarCheck` | every year | [Les énergies renouvelables](https://www.les-energies-renouvelables.eu/conseils/photovoltaique/maintenance-depannage-dinstallations-solaires/maintenance-photovoltaique-panneau-solaire/): once a year, with clear water and no pressure |
| Cooker hood | `hoodClean` | every month | [Bosch](https://www.bosch-home.fr/nos-astuces/nos-conseils/hottes/entretien-filtres), a manufacturer: every month |
|  | `hoodCharcoal` | every 6 months | [Bosch](https://www.bosch-home.fr/nos-astuces/nos-conseils/hottes/entretien-filtres), a manufacturer: every 6 months for a usual one |
| Lawn | `lawnFeed` | Mar to Mar | [RHS](https://www.rhs.org.uk/advice/in-month/march/lawns): in late March, only if it grows poorly |
|  | `lawnScarify` | Oct to Oct | [RHS](https://www.rhs.org.uk/advice/in-month/october/lawns): October, and [RHS](https://www.rhs.org.uk/advice/in-month/september/lawns): September where it is colder |
| Swimming pool | `poolStart` | Apr to May | [Aquilus](https://www.aquilus-piscines.com/conseils/tous-nos-conseils-piscine/hivernage-piscine-guide-complet/), a builder: once the water is above 12 °C. The months are a choice of ours |
|  | `poolWinter` | Oct to Nov | [Aquilus](https://www.aquilus-piscines.com/conseils/tous-nos-conseils-piscine/hivernage-piscine-guide-complet/), a builder: once the water is below 12 °C, and before it freezes. The months are a choice of ours |
| Wooden terrace | `deckClean` | every 6 months | [Guide Terrasse Bois](https://guide-terrasse-bois.fr/entretien): twice a year, in spring and autumn |
|  | `deckOil` | every year | [Guide Terrasse Bois](https://guide-terrasse-bois.fr/entretien): once or twice a year. Only for the look |
| Automatic watering | `irrigationDrain` | Oct to Nov | [Gardening Know How](https://www.gardeningknowhow.com/garden-how-to/watering/how-to-winterize-sprinklers): before the first hard freeze. The months are a choice of ours |
| Outdoor tap | `tapDrain` | Oct to Nov | [Gardening Know How](https://www.gardeningknowhow.com/garden-how-to/watering/how-to-winterize-an-outdoor-faucet): before the first hard freeze. The months are a choice of ours |
| Hedge trimmer | `trimmerStore` | Nov to Nov | [Stihl](https://www.stihl.com.au/en/work-technique-power-tool-maintenance/work-technology-tool-maintenance/hedge-trimmer-tips/hedge-trimmer-maintenance), a manufacturer: before a long storage, and empty the tank beyond 3 months. The months are a choice of ours |
| Chainsaw | `chainsawCheck` | every month | [Husqvarna](https://www.husqvarna.com/uk/support/husqvarna-self-service/chainsaw-maintenance-ka-01541/), a manufacturer: lists of what to check every month, every week and before each use |
| Wisteria | `wisteriaSummer` | Jul to Aug | [RHS](https://www.rhs.org.uk/plants/wisteria/pruning-guide): to five or six leaves, in July or August |
|  | `wisteriaWinter` | Jan to Feb | [RHS](https://www.rhs.org.uk/plants/wisteria/pruning-guide): the same shoots, in January or February |
| Camellia | `camelliaFeed` | Mar to Apr | [RHS](https://www.rhs.org.uk/plants/camellia/growing-guide): in spring |
|  | `camelliaPrune` | Apr to May | [RHS](https://www.rhs.org.uk/plants/camellia/growing-guide): after the flowers, only if needed. The months are a choice of ours |
|  | `camelliaWater` | Jun to Aug | [RHS](https://www.rhs.org.uk/plants/camellia/growing-guide): all summer, when next year's buds form |
| Rhododendron or azalea | `rhodoMulch` | Mar to Apr | [RHS](https://www.rhs.org.uk/plants/rhododendron/growing-guide): each spring, while the soil is moist |
|  | `rhodoDeadhead` | May to Jun | [RHS](https://www.rhs.org.uk/plants/rhododendron/growing-guide): faded flowers and dead wood, nothing more. The months are a choice of ours |
| Lilac | `lilacPrune` | May to Jun | [RHS](https://www.rhs.org.uk/plants/types/trees/trees-shrubs-light-pruning): immediately after the flowers. [NC State](https://plants.ces.ncsu.edu/plants/syringa-vulgaris/): they come in the middle or at the end of spring |
| Forsythia | `forsythiaPrune` | Apr to Apr | [RHS](https://www.rhs.org.uk/plants/forsythia/growing-guide): middle of the spring, immediately after the flowers |
| Boxwood | `boxTrim` | Aug to Aug | [RHS](https://www.rhs.org.uk/plants/box/growing-guide): in August, once the new shoots are hard |
| Bamboo | `bambooFeed` | Mar to Apr | [RHS](https://www.rhs.org.uk/advice/profile?PID=79): in spring, on a poor and light soil |
| Clematis | `clematisPrune` | Feb to Feb | [RHS](https://www.rhs.org.uk/plants/clematis/pruning-guide): groups 2 and 3 in February, group 1 after its flowers |
| Dahlia | `dahliaPlant` | May to Jun | [RHS](https://www.rhs.org.uk/plants/dahlia/growing-guide): late May, or June where it is colder. Tubers alone can go in from the middle of April |
|  | `dahliaLift` | Oct to Nov | [RHS](https://www.rhs.org.uk/plants/dahlia/growing-guide): after the first frosts, by late November |
| Pelargonium | `pelargoniumOut` | May to Jun | [RHS](https://www.rhs.org.uk/plants/pelargonium/growing-guide): not before the end of May in most of the United Kingdom |
|  | `pelargoniumIn` | Oct to Oct | [RHS](https://www.rhs.org.uk/plants/pelargonium/growing-guide): before the frosts. The months are a choice of ours |
| Buddleja | `buddlejaPrune` | Mar to Apr | [RHS](https://www.rhs.org.uk/plants/buddleja/growing-guide): late March to the middle of April |
| Garden hibiscus | `hibiscusPrune` | Mar to Apr | [NC State](https://plants.ces.ncsu.edu/plants/hibiscus-syriacus/): in spring. [RHS](https://www.rhs.org.uk/plants/types/shrubs/summer-autumn-pruning-guide): early to middle of spring for what flowers late |
| Hebe | `hebeTidy` | Apr to May | [RHS](https://www.rhs.org.uk/plants/hebe/growing-guide): rarely needed, and lightly. [RHS](https://www.rhs.org.uk/plants/types/shrubs/evergreen-pruning-guide): April to May for evergreens |

## Adding some

To the guide: add an entry to `GUIDE`, with its name, the words it is found by and its tasks in every language in `app/js/i18n.js`, and one line
for each task above, with the page that was read. The tests refuse a task without its line, or with other dates. The id of an entry is saved in the data: never change it.

To the tasks of an area: add a list in `TEMPLATES` under the icon of the area, such as `pool`, then the names in every language in `app/js/i18n.js`. The app
proposes it to the areas that have this icon.
