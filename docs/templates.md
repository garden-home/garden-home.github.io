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

Mowing, weeding, mulching, collecting the leaves and cleaning the tools are also in the [maintenance guide](#maintenance-guide), with the same names, their dates and the pages that were read. Without a source, from common practice: checking the watering from April to May.

Mowing and weeding have the same months as in the guide.

## Maintenance guide

The tasks of an appliance, a tree, a plant, a vehicle or an animal are in `app/js/guide.js`. The app proposes them when an item is added, from its name, or from the page of an item. The entry chosen
is [saved with the item](data-format.md#items). The plants are in open ground, except those of the section *Plants in a pot*.

Every task was checked on 28 December 2026, or on 29 December 2026 from the gas cooker on, or on 30 December 2026 for the flower bed, the garden tools, mowing and the dead leaves, or on 31 December 2026 from the gate on, drip irrigation included, or on 1 January 2027 from the car on, the fence to the terrace included, and for the weekly tasks of the pool, or on 2 January 2027 for the garage door, against the page linked here, which was opened and read. A task that no page confirms is not proposed: the search for psyllids on the silk tree and
the dead wood of the fir were removed for that reason. When a page gives no month or no frequency, the last column says so. The British and American pages speak of their own climate, and nothing was tried in a garden.

What is repeated is only proposed for [some months](technical.md#when-a-task-has-to-be-done) when it makes no sense in the others. Every entry was reviewed for that on 1 January 2027. These stay all the year on purpose: the safety device of the pool, as the water is still there in winter; the
watering of the plants in a pot; the fleas, which the source says all year round; and the chainsaw, whose months depend on its use. What is done twice a year stays so too: a period would leave one of them out.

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
| Fir | `firWater` | every week, Jun to Aug | [RHS](https://www.rhs.org.uk/plants/types/conifers/growing-guide): regular watering for two years, mostly in dry and hot spells. A conifer needs very little pruning, so none is proposed. The frequency is a choice of ours |
|  | `firCones` | Oct to Nov | [WSL](https://mastweb.wsl.ch/en/recognise-seed-mast/norway-spruce/), the Swiss institute for forests, on the spruce: its cones open in late winter, and the empty ones can stay on the tree until the following autumn or longer. The months are a choice of ours, those of the dead leaves |
| Cypress hedge | `cypress` | Aug to Aug | [RHS](https://www.rhs.org.uk/plants/leylandii/pruning-guide): from April to the end of August, never in the old wood. The last month, because birds nest until then |
| Hedge | `hedge` | Aug to Sep | [RHS](https://www.rhs.org.uk/plants/types/hedges/pruning-hedges): late summer for holly or beech, early autumn for thuja, earlier for other conifers. Birds nest from March to August |
| Papyrus | `papyrusWater` | every week, Jun to Aug | [Wisconsin](https://hort.extension.wisc.edu/articles/papyrus-cyperus-papyrus/): a plant of swamps, kept very moist. The months are those of the dry season. The frequency is a choice of ours |
|  | `papyrusCut` | Oct to Nov | [Wisconsin](https://hort.extension.wisc.edu/articles/papyrus-cyperus-papyrus/): cut the stems with brown heads; the rhizomes must not freeze, shelter it below 4 °C. [RHS](https://www.rhs.org.uk/plants/5206/cyperus-papyrus/details): not hardy (H1C) |
| Banana | `bananaProtect` | Nov to Dec | [RHS](https://www.rhs.org.uk/plants/articles/wisley/protecting-bananas-over-winter): after the first light frosts, before the hard ones |
|  | `bananaUnwrap` | Apr to May | [RHS](https://www.rhs.org.uk/garden-jobs/when-to-plant-out-tender-plants-avoiding-late-frosts): late April or early May |
| Feijoa | `feijoaHarvest` | Oct to Nov | [Florida](https://ask.ifas.ufl.edu/publication/HS1424/pdf): from September to November, depending on the variety |
|  | `feijoaMulch` | Nov to Nov | [NC State](https://plants.ces.ncsu.edu/plants/acca-sellowiana/): mulch protects the shallow roots. [RHS](https://www.rhs.org.uk/plants/banana/growing-guide): mulches are laid from November to February |
|  | `feijoaPrune` | May to May | [RHS](https://www.rhs.org.uk/plants/26630/acca-sellowiana/details): only what the winter damaged, in late spring |
| Catalpa | `catalpa` | Feb to Mar | [RHS](https://www.rhs.org.uk/plants/3201/catalpa-bignonioides/details): pruning group 1. [RHS](https://www.rhs.org.uk/plants/types/trees/trees-shrubs-light-pruning): that group is pruned lightly in late winter or early spring |
| Rose | `roses` | Feb to Mar | [RHS](https://www.rhs.org.uk/plants/roses/pruning-guide) |
|  | `rosesFeed` | Mar to Apr | [RHS](https://www.rhs.org.uk/plants/roses/growing-guide): in March or April, and again in the middle of the summer |
|  | `rosesDeadhead` | every 2 weeks, Jun to Sep | [RHS](https://www.rhs.org.uk/advice/profile?pID=129&cID=1106): as soon as the flowers fade. The months are those of the flowers. The frequency is a choice of ours |
| Crape myrtle | `crapeMyrtle` | Feb to Mar | [NC State](https://plants.ces.ncsu.edu/plants/lagerstroemia-indica/): late winter or spring, before the new growth |
| Palm | `palmCut` | Nov to Feb | [Royan](https://ville-royan.fr/documents/d/royan-1/papillon_palmivore-pdf): not from May to September. [INRAE](https://jardin-thuret.hub.inrae.fr/media/files/affiche-lutte-au-jardin-vt): the weevil flies from March to October |
|  | `palmPests` | every month, Mar to Oct | [Royan](https://ville-royan.fr/documents/d/royan-1/papillon_palmivore-pdf) and [INRAE](https://jardin-thuret.hub.inrae.fr/media/files/affiche-lutte-au-jardin-vt). How often is a choice of ours. The months are those in which the weevil flies |
| Silk tree | `silkPrune` | Mar to Mar | [RHS](https://www.rhs.org.uk/plants/26447/albizia-julibrissin/details): pruning group 1. [RHS](https://www.rhs.org.uk/plants/types/trees/trees-shrubs-light-pruning): lightly, in late winter or early spring |
| Maple | `maplePrune` | Nov to Dec | [RHS](https://www.rhs.org.uk/pruning/bleeding-from-cuts): a Japanese maple after its leaves fall and before January, or its sap bleeds. Snakebark maples are pruned in late summer |
|  | `mapleMulch` | Apr to Apr | [RHS](https://www.rhs.org.uk/plants/acer/japanese-maples/growing-guide): in spring |
| Oleander | `oleanderPrune` | Mar to Mar | [Gardening Know How](https://www.gardeningknowhow.com/ornamental/shrubs/oleander/pruning-oleander-shrubs.htm): late winter to early spring, not in autumn because of frost. [Consoglobe](https://www.consoglobe.com/taille-laurier-rose-cg) says October or November, for one in a pot that is taken indoors |
|  | `oleanderProtect` | Nov to Nov | [Gardening Know How](https://www.gardeningknowhow.com/ornamental/shrubs/oleander/oleander-winter-care.htm): mulch the roots in autumn, and cover the leaves when it freezes |
| Trumpet vine | `trumpetPrune` | Feb to Mar | [RHS](https://www.rhs.org.uk/plants/campsis/growing-guide): late winter |
|  | `trumpetSuckers` | every month, May to Sep | [NC State](https://plants.ces.ncsu.edu/plants/campsis-radicans/): it suckers a lot, and mowing the suckers discourages them. The months are those of the growth. The frequency is a choice of ours |
| Four o'clock flower | `fourSow` | May to Jun | [Wisconsin](https://hort.extension.wisc.edu/articles/four-oclocks-mirabilis-jalapa/): outdoors once it no longer freezes. The seeds and the roots are toxic |
|  | `fourThin` | Jun to Jul | [Wisconsin](https://hort.extension.wisc.edu/articles/four-oclocks-mirabilis-jalapa/): 30 to 60 cm apart. The months follow the sowing |
|  | `fourMulch` | Nov to Nov | [RHS](https://www.rhs.org.uk/plants/11156/wd/details): dry mulch in winter |
| Apple or pear tree | `fruit` | Nov to Feb | [RHS](https://www.rhs.org.uk/fruit/apples/winter-pruning): from November to early March |
| Hydrangea | `hydrangeas` | Mar to Apr | [RHS](https://www.rhs.org.uk/plants/hydrangea/shrubby/growing-guide): middle of the spring for the common ones, early spring for the others |
| Lavender | `lavender` | Aug to Sep | [RHS](https://www.rhs.org.uk/plants/lavender/growing-guide): late summer, just after the flowers, never in the old wood |
| Pellet stove | `pelletService` | every year | [Ministry of health](https://sante.gouv.fr/sante-et-environnement/batiments/article/intoxications-au-monoxyde-de-carbone): **law** in France for every stove that burns something, by a professional |
| Roof | `roofCheck` | every year | [Agence Qualité Construction](https://qualiteconstruction.com/wp-content/uploads/2024/05/Fiche-Pathologie-Batiment-G09-Entretien-Maintenance-Couvertures-AQC.pdf), a French body for the quality of buildings: every year, and after strong winds, storms or snow. The person looks at what can be seen, and a professional does the rest. A broken tile or slate is replaced without delay. Looking from the ground is a choice of ours, as the sheet warns about falls |
|  | `roofAttic` | every year | [Agence Qualité Construction](https://qualiteconstruction.com/wp-content/uploads/2024/05/Fiche-Pathologie-Batiment-G09-Entretien-Maintenance-Couvertures-AQC.pdf): the underside of the roof, from the attic if it can be reached, shows even small leaks |
|  | `roofMoss` | every 5 years | [Matmut](https://www.matmut.fr/assurance/habitation/conseils/demoussage-toiture), an insurer: every 5 to 10 years, in spring. We take the shortest, for a roof in the shade or under trees |
| Gutters | `guttersClean` | every 6 months | [Quebec](https://www.quebec.ca/habitation-territoire/espace-partenaires-informations-habitation/expertise-technique-habitation/fiches-dinformation-technique/lentretien-et-le-nettoyage-des-gouttieres-un-mal-necessaire-partenaires-en-habitation): at least twice a year, in spring and autumn, more often under trees |
|  | `guttersDrain` | every year | [Agence Qualité Construction](https://qualiteconstruction.com/wp-content/uploads/2024/05/Fiche-Pathologie-Batiment-G09-Entretien-Maintenance-Couvertures-AQC.pdf): the gullies at the foot of the downpipes, to see whether the water flows well, and its color |
| Water softener | `softenerSalt` | every month | [Domomat](https://www.domomat.com/guides/chauffe-eau-traitement-eau/entretien-adoucisseur-d-eau), a shop: at least once a month |
|  | `softenerFilter` | every 6 months | [Domomat](https://www.domomat.com/guides/chauffe-eau-traitement-eau/entretien-adoucisseur-d-eau), a shop: every 6 months |
|  | `softenerService` | every year | [Domomat](https://www.domomat.com/guides/chauffe-eau-traitement-eau/entretien-adoucisseur-d-eau), a shop: at least once a year |
| Septic tank | `septicEmpty` | every 4 years | [Prefecture of Vaucluse](https://www.vaucluse.gouv.fr/Actions-de-l-Etat/Transition-ecologique-et-prevention-des-risques/Eau-et-milieux-aquatiques/Qualite-des-eaux-Pollution-Eaux-pluviales-et-assainissement-des-eaux-usees/Eaux-usees-Assainissement/Agrements-des-vidangeurs): **law** in France, at half of the useful volume, about every 4 years |
| Solar panels | `solarCheck` | every year | [Les énergies renouvelables](https://www.les-energies-renouvelables.eu/conseils/photovoltaique/maintenance-depannage-dinstallations-solaires/maintenance-photovoltaique-panneau-solaire/): once a year, with clear water and no pressure |
| Cooker hood | `hoodClean` | every month | [Bosch](https://www.bosch-home.fr/nos-astuces/nos-conseils/hottes/entretien-filtres), a manufacturer: every month |
|  | `hoodCharcoal` | every 6 months | [Bosch](https://www.bosch-home.fr/nos-astuces/nos-conseils/hottes/entretien-filtres), a manufacturer: every 6 months for a usual one |
| Lawn | `lawnMow` | every 2 weeks, Mar to Oct | [RHS](https://www.rhs.org.uk/lawns/mowing): every week or two from March to October, depending on growth |
|  | `lawnLeaves` | Oct to Dec | [RHS](https://www.rhs.org.uk/advice/in-month/october/lawns): in October, so that they do not smother the grass. [RHS](https://www.rhs.org.uk/soil-composts-mulches/leaf-mould): in autumn, on a dry day. The last months are a choice of ours |
|  | `lawnFeed` | Mar to Mar | [RHS](https://www.rhs.org.uk/advice/in-month/march/lawns): in late March, only if it grows poorly |
|  | `lawnScarify` | Oct to Oct | [RHS](https://www.rhs.org.uk/advice/in-month/october/lawns): October, and [RHS](https://www.rhs.org.uk/advice/in-month/september/lawns): September where it is colder |
| Flower bed | `flowerBedWeed` | every 2 weeks, Mar to Aug | [RHS](https://www.rhs.org.uk/prevention-protection/weeds-non-chemical-control): regularly in spring and summer. The frequency is a choice of ours |
|  | `flowerBedMulch` | Feb to Mar | [RHS](https://www.rhs.org.uk/soil-composts-mulches/how-to-mulch-with-organic-matter): every year in late winter or early spring, before the weeds start |
|  | `flowerBedDivide` | Sep to Oct | [RHS](https://www.rhs.org.uk/plants/types/perennials/dividing): every two or three years, in spring or from September to November for those that flower in summer |
|  | `flowerBedBulbs` | Sep to Nov | [RHS](https://www.rhs.org.uk/plants/types/bulbs/planting): in autumn, daffodils and crocuses preferably by the end of September |
| Garden tools | `gardenToolsClean` | Dec to Feb | [RHS](https://www.rhs.org.uk/garden-jobs/cleaning-tools): clean after every use, dried and oiled, and kept sharp. The months are a choice of ours |
| Swimming pool | `poolStart` | Apr to May | [Aquilus](https://www.aquilus-piscines.com/conseils/tous-nos-conseils-piscine/hivernage-piscine-guide-complet/), a builder: once the water is above 12 °C. The months are a choice of ours |
|  | `poolWinter` | Oct to Nov | [Aquilus](https://www.aquilus-piscines.com/conseils/tous-nos-conseils-piscine/hivernage-piscine-guide-complet/), a builder: once the water is below 12 °C, and before it freezes. The months are a choice of ours |
|  | `poolWater` | every week, May to Oct | [Guide-Piscine](https://www.guide-piscine.fr/carnet-d-entretien/frequence-d-entretien-et-de-traitement-d-une-piscine-5056_A): twice a week for the pH and once for the chlorine, more often in a heat wave. Every week is a choice of ours. The months are a choice of ours, between the start and the winter |
|  | `poolSkimmers` | every week, May to Oct | [Guide-Piscine](https://www.guide-piscine.fr/carnet-d-entretien/la-check-list-pour-l-entretien-d-une-piscine-en-ete-4087_A): in summer, the water at three quarters of the skimmers. The frequency is a choice of ours. The months too |
|  | `poolClean` | every week, May to Oct | [Guide-Piscine](https://www.guide-piscine.fr/carnet-d-entretien/la-check-list-pour-l-entretien-d-une-piscine-en-ete-4087_A): once a week, at least for the bottom. The months are a choice of ours |
|  | `poolSafety` | every week | [Guide-Piscine](https://www.guide-piscine.fr/carnet-d-entretien/frequence-d-entretien-et-de-traitement-d-une-piscine-5056_A): every week. [Service-Public](https://www.service-public.gouv.fr/particuliers/actualites/A16519): having one is the **law** in France for a private pool in the ground |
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
|  | `camelliaWater` | every week, Jun to Aug | [RHS](https://www.rhs.org.uk/plants/camellia/growing-guide): all summer, when next year's buds form. The frequency is a choice of ours |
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
| Gas cooker | `cookerBurners` | every month | [Selectra](https://selectra.info/energie/actualites/marche/flamme-jaune-gaziniere-danger): soapy water and a soft brush, against a yellow flame. [Bosch](https://www.bosch-home.fr/nos-services/aide-en-ligne/nettoyage-plaque-de-cuisson), a manufacturer: soapy water. The frequency is a choice of ours |
|  | `cookerHose` | every year | [Selectra](https://selectra.info/energie/actualites/marche/tuyau-gaz-detendeur-date-peremption): **law** in France, replaced before the date printed on it, or as soon as it is damaged. It proposes to check it in September: every year is a choice of ours |
| Hob | `hobClean` | every month | [Bosch](https://www.bosch-home.fr/nos-services/aide-en-ligne/nettoyage-plaque-de-cuisson), a manufacturer: a scraper made for glass, then a cleaner for hobs and a soft cloth. The frequency is a choice of ours |
| Microwave | `microwaveClean` | every month | [Bosch](https://www.bosch-home.fr/nos-services/aide-en-ligne/comment-nettoyer-four-a-micro-ondes), a manufacturer: wash the glass plate in soapy water, and wipe the inside with a damp cloth. The frequency is a choice of ours |
| Coffee machine | `coffeeDescale` | every 3 months | [De'Longhi](https://www.delonghi.com/fr-fr/e/r/detartrage-machine-a-cafe), a manufacturer: when the machine asks for it, more often with hard water or daily use. The frequency is a choice of ours |
| Kettle | `kettleDescale` | every 3 months | [De'Longhi](https://www.delonghi.com/fr-fr/faqs/Comment-puis-je-d%C3%A9tartrer-ma-bouilloire-/a/6854), a manufacturer: every three months with very soft water, every month with very hard water |
| Radiators | `radiatorBleed` | Aug to Sep | [Selectra](https://selectra.info/energie/actualites/marche/purger-depoussierer-radiateurs-geste-aout-prepare-hiver): once a year, ideally at the end of the summer, then check the pressure of the boiler |
|  | `radiatorDust` | Sep to Sep | [Selectra](https://selectra.info/energie/actualites/marche/purger-depoussierer-radiateurs-geste-aout-prepare-hiver): thoroughly before the heating season, then every month once they are on |
| Windows | `windowsClean` | every 6 months | [K-Line](https://www.pro.k-line.fr/pdf/Documentation_commerciale/Entretien/entretien_menuiseries.pdf), a manufacturer: at least once a year for the frames, every six months in a dense town, by the sea or near industry. Every six months is a choice of ours |
|  | `windowsGrease` | every year | [K-Line](https://www.pro.k-line.fr/pdf/Documentation_commerciale/Entretien/entretien_menuiseries.pdf), a manufacturer: some mechanical parts once a year, and check that the drain holes are clear |
| Roller shutter | `shutterClean` | every year | [K-Line](https://www.pro.k-line.fr/pdf/Documentation_commerciale/Entretien/entretien_volets_roulants.pdf), a manufacturer: once or twice a year, every six months in a dense town, by the sea or near industry. It gives no frequency for the grease |
| Lemon or citrus tree in a pot | `lemonRepot` | Mar to Apr | [RHS](https://www.rhs.org.uk/fruit/citrus/grow-your-own): in spring, once roots come out of the holes, and topdress in the other years |
|  | `lemonFeed` | Mar to Apr | [RHS](https://www.rhs.org.uk/fruit/citrus/grow-your-own): from late March to October, rich in nitrogen |
|  | `lemonOut` | May to Jun | [RHS](https://www.rhs.org.uk/fruit/citrus/grow-your-own): outdoors in summer, in a sunny and sheltered spot. The months are a choice of ours |
|  | `lemonIn` | Oct to Oct | [RHS](https://www.rhs.org.uk/fruit/citrus/grow-your-own): as soon as the nights get colder in autumn. The months are a choice of ours |
|  | `lemonWinterFeed` | Nov to Nov | [RHS](https://www.rhs.org.uk/fruit/citrus/grow-your-own): from November to the middle of March, more balanced |
| Ficus in a pot | `ficusRepot` | Mar to Apr | [RHS](https://www.rhs.org.uk/plants/ornamental-figs/growing-guide): every couple of years in spring, and topdress in the other years |
|  | `ficusFeed` | every month, Apr to Aug | [RHS](https://www.rhs.org.uk/plants/ornamental-figs/growing-guide): from spring to late summer. [RHS](https://www.rhs.org.uk/plants/types/houseplants/growing-guide): once or twice a month for houseplants |
| Monstera in a pot | `monsteraFeed` | every month, Apr to Sep | [RHS](https://www.rhs.org.uk/plants/11192/monstera-deliciosa-f/details): every month while it grows. The months are a choice of ours |
|  | `monsteraLeaves` | every month | [RHS](https://www.rhs.org.uk/plants/swiss-cheese-plants/how-to-grow-swiss-cheese-plants): regularly, against dust and insects. The frequency is a choice of ours |
|  | `monsteraRepot` | every 3 years | [RHS](https://www.rhs.org.uk/plants/swiss-cheese-plants/how-to-grow-swiss-cheese-plants): after a year or two, then every few years. The frequency is a choice of ours |
| Aloe vera in a pot | `aloeFeed` | every month, May to Aug | [RHS](https://www.rhs.org.uk/plants/981/aloe-vera/details): every month from May to August |
|  | `aloeDry` | Nov to Nov | [RHS](https://www.rhs.org.uk/plants/981/aloe-vera/details): very sparingly in winter. The months are a choice of ours |
| Papyrus in a pot | `pottedPapyrusWater` | every week | [RHS](https://www.rhs.org.uk/plants/301707/cyperus-papyrus-graceful-grasses-king-tut/details): in a shallow tray of water at all times. The frequency is a choice of ours |
|  | `pottedPapyrusFeed` | every month, Apr to Sep | [RHS](https://www.rhs.org.uk/plants/301707/cyperus-papyrus-graceful-grasses-king-tut/details): every month while it grows. The months are a choice of ours |
|  | `pottedPapyrusIn` | Oct to Oct | [RHS](https://www.rhs.org.uk/plants/301707/cyperus-papyrus-graceful-grasses-king-tut/details): outdoors in summer only, not below 5 °C (H1C). The months are a choice of ours |
| Orchid | `orchidWater` | every week | [RHS](https://www.rhs.org.uk/plants/phalaenopsis/growing-guide): every week while it grows, a little less in winter, for the moth orchid |
|  | `orchidRepot` | every 2 years | [RHS](https://www.rhs.org.uk/plants/phalaenopsis/growing-guide): after two years in the same compost, or once it is too large |
| Peace lily | `peaceLilyRepot` | Mar to Apr | [RHS](https://www.rhs.org.uk/plants/peace-lilies/how-to-grow-peace-lilies): in spring, only when the roots are densely packed |
|  | `peaceLilyFeed` | every month, Apr to Oct | [RHS](https://www.rhs.org.uk/plants/peace-lilies/how-to-grow-peace-lilies): from April to October, every few weeks. [RHS](https://www.rhs.org.uk/plants/17623/spathiphyllum-wallisii/details): every month |
| Gate | `gateCheck` | every year | [Profalux](https://www.profalux-pro.com/download/1.%20Notices,%20Plans,%20Technique/4.%20Portails/Notice%20depose%20et%20entretien%20portail%20battant%20et%20coulissant/Notice%20depose%20et%20entretien%20portail%20battant%20et%20coulissant.pdf), a manufacturer: at least once a year for the checks, and wash it regularly with clear water, without detergent |
| Electric gate | `electricGateCheck` | every year | [Profalux](https://www.profalux-pro.com/download/1.%20Notices,%20Plans,%20Technique/4.%20Portails/Notice%20depose%20et%20entretien%20portail%20battant%20et%20coulissant/Notice%20depose%20et%20entretien%20portail%20battant%20et%20coulissant.pdf), a manufacturer: at least once a year, with the list of what to check for a swing gate, a sliding one and the motor |
|  | `electricGateGrease` | every year | [Spareka](https://www.spareka.fr/comment-reparer/motorisation-de-portail/portail-battant/comment-entretenir-et-reparer-la-motorisation-d-un-portail-battant), a shop of spare parts: once a year for a swing gate. [Spareka](https://www.spareka.fr/comment-reparer/motorisation-de-portail/portail-coulissant/comment-entretenir-et-reparer-la-motorisation-d-un-portail-coulissant) gives no frequency for the axles and rollers of a sliding one |
|  | `electricGateSafety` | every 6 months | [Spareka](https://www.spareka.fr/comment-reparer/motorisation-de-portail/portail-battant/comment-entretenir-et-reparer-la-motorisation-d-un-portail-battant), a shop of spare parts: regularly. The frequency is a choice of ours |
|  | `electricGateBox` | every 6 months | [Spareka](https://www.spareka.fr/comment-reparer/motorisation-de-portail/portail-battant/comment-entretenir-et-reparer-la-motorisation-d-un-portail-battant), a shop of spare parts: look for insects twice a year, and clean it three times a year |
|  | `electricGateRail` | every month | [Spareka](https://www.spareka.fr/comment-reparer/motorisation-de-portail/portail-coulissant/comment-entretenir-et-reparer-la-motorisation-d-un-portail-coulissant), a shop of spare parts: at least once a month |
| Front door | `frontDoorCare` | every year | [K-Line](https://www.k-line.fr/entretien-garanties-et-service-apres-vente), a manufacturer: once a year for the moving parts, and for washing where the air is clean, or every six months in a dense town, by the sea or near industry |
| Patio door or French door | `patioDoorClean` | every 6 months | [K-Line](https://www.k-line.fr/entretien-garanties-et-service-apres-vente), a manufacturer: once a year, or every six months in a dense town, by the sea or near industry. Every six months is a choice of ours |
|  | `patioDoorGrease` | every year | [K-Line](https://www.k-line.fr/entretien-garanties-et-service-apres-vente), a manufacturer: some moving parts once a year, and check that the drain holes are clear |
| Garage door | `garageDoorCheck` | every year | [a notice sold by Castorama](https://media.castorama.fr/is/content/Castorama/3596388733137_mnl_FR_CFpdf), for an up-and-over door: at least every year, by a specialist: the whole door, its fixings, the tension of its springs and its lock. We propose what can be seen and tightened. Another [notice](https://media.castorama.fr/is/content/Castorama/3663602475606_mnl_FR_CFpdf) says twice a year, for EN 13241-1 |
|  | `garageDoorOil` | every year | [a notice sold by Castorama](https://media.castorama.fr/is/content/Castorama/3596388733137_mnl_FR_CFpdf), for an up-and-over door: oil the points of rotation, without grease, and clean the rails without greasing them. The other [notice](https://media.castorama.fr/is/content/Castorama/3663602475606_mnl_FR_CFpdf) says every three months |
|  | `garageDoorWash` | every 6 months | [Protégez-Vous](https://www.protegez-vous.ca/habitation/comment-entretenir-porte-garage), a consumer organisation: in spring and autumn, never at high pressure. [Novoferm](https://www.novoferm.fr/fileadmin/user_upload/NOVOFERM-LIVRET-ENTRETIEN.pdf), a manufacturer: twice a year in the country, four times in a town or by the sea |
| Sprinkler | `sprinklerFlush` | Apr to Apr | [Utah State University](https://extension.usu.edu/yardandgarden/research/irrigation-system-maintenance): before the first watering of the season. The month is a choice of ours |
|  | `sprinklerCheck` | every month, Apr to Sep | [Utah State University](https://extension.usu.edu/yardandgarden/research/irrigation-system-maintenance): at least once a month during the season. The months are a choice of ours |
| Solenoid valve | `solenoidValveBox` | every year | [Utah State University](https://extension.usu.edu/yardandgarden/research/irrigation-system-maintenance): before the season, with every wire. [Rain Bird](https://www.rainbird.com/25ways/_media/irrigation_system_maintenance_check_sheet.pdf), a manufacturer: clean the valve boxes once a year, for a golf course |
| Drip irrigation | `dripFlush` | Apr to Apr | [Utah State University](https://extension.usu.edu/yardandgarden/research/irrigation-system-maintenance): before the first watering of the season, by taking off the end caps. The month is a choice of ours |
|  | `dripCheck` | every month, Apr to Sep | [Utah State University](https://extension.usu.edu/yardandgarden/research/irrigation-system-maintenance): at least once a month during the season. Replace the clogged emitters, and add a filter if there is none. The months are a choice of ours |
| Irrigation controller | `controllerStart` | Mar to Apr | [Utah State University](https://extension.usu.edu/yardandgarden/research/irrigation-system-maintenance): at the beginning of each season, with its wires. The months are a choice of ours |
| Well | `wellTest` | every year | [EPA](https://www.epa.gov/privatewells/protect-your-homes-water), the American environment agency: every year for bacteria and nitrates, and after a flood or work on the well |
|  | `wellInspect` | every year | [EPA](https://www.epa.gov/privatewells/protect-your-homes-water), the American environment agency: periodically. The frequency is a choice of ours |
| Well pump | `wellPumpDrain` | Oct to Nov | [Selectra](https://selectra.info/energie/actualites/marche/surpresseur-puits-demarre-sans-arret-vessie), from the manual of Grundfos, a manufacturer: before the first frosts. The months are a choice of ours |
| Pressure tank | `tankPressure` | every 6 months | [HelloPro](https://conseils.hellopro.fr/comment-installer-un-reservoir-a-vessie-3876.html), a trade directory: every 6 months. [Selectra](https://selectra.info/energie/actualites/marche/surpresseur-puits-demarre-sans-arret-vessie): once a year for Grundfos, a manufacturer, every 6 to 12 months for shops |
| Pool filtration | `filtrationWinter` | Oct to Nov | [Guide-Piscine](https://www.guide-piscine.fr/hivernage-piscine/hiverner-le-systeme-de-filtration-d-une-piscine-4401_A): essential when the pool is shut down for the winter. The months are a choice of ours |
| Pool pump | `poolPumpBasket` | every week, May to Oct | [Guide-Piscine](https://www.guide-piscine.fr/pompe-de-piscine/bien-entretenir-sa-pompe-de-piscine-4346_A): very regularly, as soon as it looks dirty through the lid. The frequency is a choice of ours. The months too |
|  | `poolPumpMotor` | every 6 months | [Guide-Piscine](https://www.guide-piscine.fr/pompe-de-piscine/bien-entretenir-sa-pompe-de-piscine-4346_A): regularly, with silicone grease for the seal. The frequency is a choice of ours |
| Sand filter | `sandBackwash` | every 2 weeks, May to Oct | [Guide-Piscine](https://www.guide-piscine.fr/filtre-a-sable/nettoyage-et-entretien-d-un-filtre-a-sable-de-piscine-4243_A): one to four times a month. The months are a choice of ours |
|  | `sandClean` | every 6 months | [Guide-Piscine](https://www.guide-piscine.fr/filtre-a-sable/nettoyage-et-entretien-d-un-filtre-a-sable-de-piscine-4243_A): about twice a year, in the middle of the season and for the winter |
|  | `sandReplace` | every 5 years | [Guide-Piscine](https://www.guide-piscine.fr/filtre-a-sable/nettoyage-et-entretien-d-un-filtre-a-sable-de-piscine-4243_A) and [Spareka](https://www.spareka.fr/comment-reparer/piscine/filtre-a-sable/comment-entretenir-un-filtre-a-sable): about every 5 years, sooner if it has set hard |
| Car | `carCheck` | every month | [TotalEnergies](https://services.totalenergies.fr/mon-vehicule/conseils-entretien/entretien-voiture-points-importants), a fuel supplier: every month |
|  | `carWipers` | every year | [TotalEnergies](https://services.totalenergies.fr/mon-vehicule/conseils-entretien/entretien-voiture-points-importants), a fuel supplier: at least once a year |
|  | `carWinter` | Oct to Nov | [TotalEnergies](https://services.totalenergies.fr/mon-vehicule/conseils-entretien/entretien-voiture-points-importants), a fuel supplier: in winter. The months are a choice of ours |
|  | `carService` | every year | [AD](https://www.ad.fr/guides/guide-conseil/entretien/faut-il-faire-reviser-sa-voiture-tous-les-ans), a chain of garages: ideally every year, never beyond two years, as the service book says. [TotalEnergies](https://services.totalenergies.fr/mon-vehicule/conseils-entretien/entretien-voiture-points-importants): every year or every 15,000 to 20,000 km |
|  | `carInspection` | every 2 years | [Service-Public](https://www.service-public.gouv.fr/particuliers/vosdroits/F33354): **law** in France, in the 6 months before the car is 4 years old, then every 2 years |
| Dog | `dogVet` | every year | [Santévet](https://www.santevet.com/articles/chiens-et-chats-quels-vaccins-sont-ils-conseilles), a pet insurer: a check-up every year, which sets when the vaccines are due: every 1, 2 or 3 years |
|  | `dogWorms` | every 3 months | [ESCCAP](https://www.esccap.org/uploads/docs/df8ba4rq_1337_ESCCAP_GL1_FR__Standalone_Deworming_Flow_Charts_v1_Dogs.pdf), the European council of veterinary parasitologists: 4 times a year for a dog that meets others outdoors, on the advice of a veterinarian. An analysis can replace it |
|  | `dogFleas` | every month | [Santévet](https://www.santevet.com/articles/entretien-du-chien-et-chat-des-gestes-au-quotidien), a pet insurer: all year round. How often depends on the product: every month is a choice of ours |
|  | `dogBrush` | every week | [Santévet](https://www.santevet.com/articles/les-gestes-d-hygiene-et-d-entretien-chez-le-chien), a pet insurer: every week as a rule, more often while it sheds |
|  | `dogTeeth` | every 3 days | [Santévet](https://www.santevet.com/articles/les-gestes-d-hygiene-et-d-entretien-chez-le-chien), a pet insurer: 2 to 3 times a week |
| Cat | `catVet` | every year | [Santévet](https://www.santevet.com/articles/chiens-et-chats-quels-vaccins-sont-ils-conseilles), a pet insurer: a check-up every year, which sets when the vaccines are due: every 1, 2 or 3 years |
|  | `catWorms` | every 3 months | [ESCCAP](https://www.esccap.org/uploads/docs/e5e5y7tc_1337_ESCCAP_GL1_FR__Standalone_Deworming_Flow_Charts_v1_Cats.pdf), the European council of veterinary parasitologists: at least 4 times a year for a cat that goes out, on the advice of a veterinarian. An analysis can replace it |
|  | `catFleas` | every month | [Santévet](https://www.santevet.com/articles/entretien-du-chien-et-chat-des-gestes-au-quotidien), a pet insurer: all year round. How often depends on the product: every month is a choice of ours |
| Litter box | `litterScoop` | every day | [Protégez-Vous](https://www.protegez-vous.ca/loisirs-et-famille/litiere-chat/litiere-chat-comment-utiliser), a consumer magazine: every day |
|  | `litterChange` | every month | [Protégez-Vous](https://www.protegez-vous.ca/loisirs-et-famille/litiere-chat/litiere-chat-comment-utiliser), a consumer magazine: about once a month |
| Cartridge filter | `cartridgeClean` | every week, May to Oct | [Guide-Piscine](https://www.guide-piscine.fr/colmatage-du-filtre/comment-nettoyer-un-filtre-a-cartouche-de-piscine-2694_A): once or twice a week when the pool is used every day. The months are a choice of ours |
| Pool robot | `poolRobotFilter` | every week, May to Oct | [Guide-Piscine](https://www.guide-piscine.fr/robot-de-piscine/filtre-robot-de-piscine-usage-et-entretien-3265_A): after each use. Every week is a choice of ours. The months too |
|  | `poolRobotBrushes` | every year | [Guide-Piscine](https://www.guide-piscine.fr/robot-de-piscine/l-entretien-d-un-robot-de-piscine-3397_A): the brushes after one season |
| Salt chlorinator | `saltCellDescale` | every 6 months | [Guide-Piscine](https://www.guide-piscine.fr/traitement-sel/nettoyage-et-detartrage-d-une-cellule-d-electrolyse-de-piscine-4828_A): twice a year with soft water, more often with hard water |
| pH controller | `phCalibrate` | every 3 months, May to Oct | [Guide-Piscine](https://www.guide-piscine.fr/ph-eau-piscine/etalonner-une-sonde-de-piscine-3408_A): when the pool starts again, and at least twice during the season. Every 3 months is a choice of ours. The months too |
| Pool cover | `poolCoverClean` | every 6 months | [Guide-Piscine](https://www.guide-piscine.fr/entretien-volet-piscine/nettoyage-d-un-volet-de-piscine-2599_A): twice a year, before the winter and when the pool starts again |
| Pool heat pump | `poolHeatPumpClean` | every 6 months | [Guide-Piscine](https://www.guide-piscine.fr/pompe-a-chaleur/entretien-et-verifications-d-une-pompe-a-chaleur-de-piscine-3247_A): twice a year for the back of the device |
|  | `poolHeatPumpService` | every year | [Guide-Piscine](https://www.guide-piscine.fr/pompe-a-chaleur/entretien-et-verifications-d-une-pompe-a-chaleur-de-piscine-3247_A): at least once a year |
|  | `poolHeatPumpDrain` | Oct to Nov | [Guide-Piscine](https://www.guide-piscine.fr/pompe-a-chaleur/hivernage-d-une-pompe-a-chaleur-de-piscine-4212_A): well before the winter. The months are a choice of ours |
| Pool liner | `linerStains` | every month, May to Oct | [Guide-Piscine](https://www.guide-piscine.fr/liner-de-piscine/comment-nettoyer-un-liner-de-piscine-2269_A): as soon as they appear. Every month is a choice of ours. The months too |
|  | `linerCheck` | every year | [Guide-Piscine](https://www.guide-piscine.fr/carnet-d-entretien/frequence-d-entretien-et-de-traitement-d-une-piscine-5056_A): every year for the lining. [Guide-Piscine](https://www.guide-piscine.fr/renover-liner/renover-ou-reparer-un-liner-de-piscine-2892_A): these are the signs of a liner that will leak |
| Bubble cover | `bubbleCoverClean` | every week, May to Sep | [Guide-Piscine](https://www.guide-piscine.fr/installation-bache/comment-nettoyer-une-bache-de-piscine-3041_A): every week. The months are a choice of ours, until it is put away |
|  | `bubbleCoverStore` | Sep to Oct | [Guide-Piscine](https://www.guide-piscine.fr/bache-de-piscine/la-bache-d-ete-pour-piscine-2159_A): at the end of the season. The months are a choice of ours |
| Fence | `fenceCheck` | Mar to Apr | [Protégez-Vous](https://www.protegez-vous.ca/habitation/comment-entretenir-cloture), a consumer organisation: look for mould, rust and a worn coating in spring, and check the fixings of its gate. We look at those of the fence at the same time |
|  | `fenceWash` | every year | [Protégez-Vous](https://www.protegez-vous.ca/habitation/comment-entretenir-cloture): once a year, whatever it is made of, never at high pressure |
| Garden wall | `wallCheck` | every year | [GOV.UK](https://www.gov.uk/guidance/your-garden-walls-better-to-be-safe), the British government: what to look at, and that walls are inspected from time to time. The frequency is a choice of ours |
| Railing | `railingCheck` | every year | [Soumission Rénovation](https://soumissionrenovation.ca/fr/blogue/comment-restaurer-garde-corps-aluminium): at least once a year, more often near a pool. Its fixings get loose, which is dangerous |
|  | `railingWash` | every 6 months | [Deckorators](https://deckorators.com/cdn/shop/files/deckorators-aluminum-railing-care-and-cleaning-guidelines-fr.pdf), a manufacturer: every six months, or every three by the sea |
| Tiled or stone terrace | `tilesClean` | every 6 months | [Kärcher](https://www.kaercher.com/fr/services/services-home-garden/informations-generales/astuces-pour-garder-sa-maison-propre/nettoyer-les-dalles-de-terrasse.html), a manufacturer: at least twice a year, joints included. [Spareka](https://www.spareka.fr/comment-reparer/jardin/nettoyeur-haute-pression/comment-nettoyer-une-terrasse-en-carrelage): high pressure must stay exceptional |

## Durations

`app/js/durations.js` tells about how long each of these tasks takes, for one item of an ordinary size. **These values have no source: they are orders of magnitude chosen by us.** The length of a hedge or the
size of a lawn changes everything. The app shows them with *about*, recognizes the task by its name, and saves nothing: the duration that a person types on a task counts instead. For the task of a group, the value is multiplied by the number of its
items that are left. The tasks of a professional have none.

## Usual groups

`GROUPS` in `app/js/guide.js` has the groups that the app proposes, each one with its entry, and the entries of their usual parts:

| Group | Parts |
|---|---|
| Automatic watering | Sprinkler, drip irrigation, solenoid valve, irrigation controller |
| Well | Well pump, pressure tank |
| Pool filtration | Pool pump, sand filter, cartridge filter, salt chlorinator, pH controller, pool heat pump |

The tasks of these groups are about the whole: `isWhole` in `context.js` knows them by their name. They take the same time whatever the number of parts, and are done at once.

## Adding some

To the guide: add an entry to `GUIDE`, with its name, the words it is found by and its tasks in every language in `app/js/i18n.js`, and one line
for each task above, with the page that was read, and its duration in `app/js/durations.js`. The tests refuse a task without its line, or with other dates. When the dates of a task change, add the former ones to `FORMER`, and its former name to `RENAMED` and `app/js/i18n.js`: the tasks that exist can then be [brought up to date](technical.md#bringing-the-tasks-up-to-date). The id of an entry is saved in the data: never change it.
An entry that is `general` gives way to any other one that the name tells. A word that starts with `!` rules the entry out when it comes before its word, or just after it with at most one word between them: a cat flap is not a cat, but a car with a trailer or with 5 seats is a car. Accessories that are not listed this way can still be taken for the animal or the car.

To the tasks of an area: add a list in `TEMPLATES` under the icon of the area, such as `pool`, then the names in every language in `app/js/i18n.js`. The app
proposes it to the areas that have this icon.
