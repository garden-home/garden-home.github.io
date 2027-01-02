// How long the tasks that the app proposes take, in minutes. These are orders of magnitude, chosen by us without any source, for one item of an ordinary
// size: a person changes them on each task. Their names are in i18n.js, as "care.<task>" and "template.<task>".

/** @type {Record<number, string>} */
const CARE = {
  5: `smokeTest safetyGroup toiletBrush toothbrushReplace towelsChange hoodCharcoal softenerSalt bedRotate cookerHose firWater papyrusWater palmPests camelliaWater
    lemonFeed lemonWinterFeed ficusFeed monsteraFeed aloeFeed aloeDry pottedPapyrusWater pottedPapyrusFeed orchidWater peaceLilyFeed
    dogWorms dogFleas dogTeeth catWorms catFleas litterScoop
    poolSafety`,
  10: `guttersDrain smokeReplace toiletDescale showerHead showerDrain bathDrain bedSheets bedProtector tapAerator washerClean washerDescale dishwasherClean dryerCondenser softenerFilter solarCheck
    hobClean microwaveClean kettleDescale monsteraLeaves tapDrain fourThin rosesFeed camelliaFeed bambooFeed lemonOut lemonIn pottedPapyrusIn
    electricGateSafety electricGateRail wellInspect poolPumpBasket sandBackwash
    carWipers
    poolRobotFilter poolWater poolSkimmers`,
  15: `roofAttic ventOutlets ventInlets basinTrap sinkTrap bedVacuum bedPillows bedDuvet hoodClean radiatorDust irrigationDrain rosesDeadhead rhodoDeadhead trumpetSuckers
    fourSow fourMulch feijoaMulch mapleMulch rhodoMulch hebeTidy hibiscusPrune lavender feijoaHarvest chainsawCheck
    electricGateBox sprinklerCheck dripFlush dripCheck solenoidValveBox controllerStart tankPressure poolPumpMotor
    carCheck dogBrush litterChange
    cartridgeClean poolRobotBrushes phCalibrate poolHeatPumpClean
    linerCheck bubbleCoverClean
    wallCheck railingCheck garageDoorCheck`,
  30: `firCones roofCheck fridgeClean ovenClean cookerBurners coffeeDescale radiatorBleed windowsGrease roses hydrangeas crapeMyrtle clematisPrune buddlejaPrune camelliaPrune lilacPrune forsythiaPrune
    boxTrim oleanderPrune oleanderProtect papyrusCut bananaUnwrap feijoaPrune silkPrune maplePrune catalpa trumpetPrune wisteriaSummer dahliaPlant dahliaLift
    pelargoniumOut pelargoniumIn mower trimmerStore lawnFeed lemonRepot ficusRepot monsteraRepot orchidRepot peaceLilyRepot
    gateCheck electricGateCheck electricGateGrease frontDoorCare patioDoorClean patioDoorGrease sprinklerFlush wellTest wellPumpDrain
    carWinter
    poolHeatPumpDrain
    linerStains
    fenceCheck railingWash garageDoorOil garageDoorWash`,
  60: `showerSealant bathSealant freezerDefrost shutterClean lawnMow lawnLeaves flowerBedWeed flowerBedDivide flowerBedBulbs gardenToolsClean fruit palmCut bananaProtect wisteriaWinter
    filtrationWinter sandClean
    saltCellDescale poolCoverClean poolClean
    bubbleCoverStore
    fenceWash`,
  120: 'heaterDescale guttersClean windowsClean deckClean tilesClean lawnScarify flowerBedMulch cypress hedge',
  180: `roofMoss poolStart poolWinter deckOil
    sandReplace`,
};
/** @type {Record<number, string>} */
const USUAL = { 15: 'watering', 10: 'tap', 60: 'mow leaves weed perennials bulbs frost tools', 120: 'scarify mulch' };

/** @type {(lists: Record<number, string>, kind: string) => [string, number][]} */
const keys = (lists, kind) => Object.entries(lists).flatMap(([minutes, ids]) => ids.split(/\s+/).map((id) => /** @type {[string, number]} */ ([`${kind}.${id}`, Number(minutes)])));

// By the key of the name of the task.
export const DURATIONS = new Map([...keys(CARE, 'care'), ...keys(USUAL, 'template')]);

// Those that a professional comes for: nothing tells how long the person has to be there.
export const PROFESSIONAL = ['boilerService', 'sweep', 'heatPumpService', 'pelletService', 'softenerService', 'septicEmpty', 'poolHeatPumpService', 'carService', 'carInspection', 'dogVet', 'catVet'];
