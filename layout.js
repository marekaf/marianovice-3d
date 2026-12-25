// Garden layout — single source of truth for the 2D plan, the 2D editor and the 3D viewer.
// All coordinates in meters. Origin: fixed model datum (near the plot NW corner); the plot polygon is
// the surveyed parcel boundary registered to the buildings. x → east, y → south (= z in the 3D viewer).
// 2D pages render at m2px pixels per meter. Regenerate zahrada-plan.svg with: node generate-svg.js
const SAUNA_BUILDING_NAME = "Sauna + storage · 4,425 × 2,41 m";
const saunaBend = {x:8.82,z:6.40,radius:1.30};
function saunaPlanks() {
  const {x,z,radius} = saunaBend, halfWidth = .4, joint = .015;
  const slabs = [];
  const add = points => slabs.push({kind:'polygon',role:'steppingSlab',points,fill:'#bbb9b3'});
  function straight(start,end,count,direction) {
    const pitch=(end-start)/count;
    for(let i=0;i<count;i++){
      const a=start+i*pitch+joint/2,b=start+(i+1)*pitch-joint/2;
      if(direction==='east')add([[a,z-radius-halfWidth],[b,z-radius-halfWidth],[b,z-radius+halfWidth],[a,z-radius+halfWidth]]);
      else add([[x+radius-halfWidth,a],[x+radius+halfWidth,a],[x+radius+halfWidth,b],[x+radius-halfWidth,b]]);
    }
  }
  straight(7.30,x,7,'east');
  const count=14, angleStep=Math.PI/(2*count);
  function point(r,angle,gap) {
    const a=angle+Math.asin(gap/r);
    return [x+r*Math.sin(a),z-r*Math.cos(a)];
  }
  for(let i=0;i<count;i++){
    const a=i*angleStep,b=(i+1)*angleStep;
    add([point(radius+halfWidth,a,joint/2),point(radius+halfWidth,b,-joint/2),
      point(radius-halfWidth,b,-joint/2),point(radius-halfWidth,a,joint/2)]);
  }
  straight(z,7.18,4,'south');
  return slabs;
}
const GARDEN = {
  m2px: 18,
  gridCellM: 2,
  gradingPlan: {source:'C.4 09/2026',westPlatform:{x:.98,y:1.93,w:7,d:15,bpv:397.5},westBank:{width:.5,northFootBpv:396.9,southFootBpv:396.95},westCounterfall:{transitionDepth:.5,stripDepth:.5,westBpv:397.48,eastBpv:397.45,geometryApproximate:true},southApronStrip:{depth:.5,westBpv:396.4,eastBpv:396.35,geometryApproximate:true},eastTerraceApron:{width:1,bankSlope:.4,levelOffset:0},mainLawnBpv:396.4,northLink:{bpv:396.85,fallNorth:.02,fallEast:.02,outletX:9.4,outletEastX:10.22,outletDiagonal:saunaBend.x+saunaBend.z,outletDepth:.035,rects:[{x:9.48,y:4.5,w:14.1,d:2.68},{x:21.28,y:7.18,w:2.3,d:4.4}]},southwestCut:{x:2.5,y:17.93,w:11.5,d:12.57,bpv:397.5,bankSlope:.35},eastStripBpv:395.4,northBankWidth:2,eastBankWidth:2},
  gradingBanks: [{"id":"north","spotFoot":[35.701,-0.6585],"spotCrest":[35.735820592065494,1.3411968586183787],"width":2,"points":[[34.13,-0.6311442786069628],[41.529999999999994,-0.759999999999998],[41.61705148016373,1.240000000000002],[34.13,1.3688557213930372]]},{"id":"east","spotFoot":[42.059,5.799],"spotCrest":[40.065572609817565,5.961009999908822],"width":2,"points":[[41.529999999999994,-0.759999999999998],[41.989999999999995,4.950000000000003],[42.68,13.439999999999998],[43.182254791431795,19.38],[41.17511803108013,19.38],[40.686836700812435,13.605259467367432],[39.99651533642947,5.111305288220545],[39.53645856131181,-0.5993994637834366]]}],
  title: "Zahrada · situace a terénní úpravy",
  docMeta: { project: "Zahrada Mariánovice", place: "Mariánovice, Benešov", drawing: "Situace — osazovací koncept", revision: "R1" },
  plot: {
    vertices: [[-2.16, 0.31], [41.86, -0.79], [43.75, 22.45], [43.3, 26.43], [42.41, 34.38], [0.3, 30.57]],
    sideLabels: [
      { text: "↔ 44.03 m (sever)", at: [19.85, -1.5] },
      { text: "↔ 23.32 m", at: [45.3, 10.83], rotate: 90 },
      { text: "↔ 12.01 m", at: [45.4, 27.4], rotate: 82 },
      { text: "↔ 42.28 m (jih)", at: [21.35, 33.9] },
      { text: "↔ 30.36 m (západ)", at: [-2.7, 15.44], rotate: -90 }
    ]
  },
  // Vehicle fleet — nominal manufacturer dimensions (m): length, width (excl. mirrors), turning
  // circle Ø. Parked nose-north; cx = lane centre; noseZ = front bumper.
  // Garage cars sit south of the north-wall workbench.
  // hinge = A-pillar distance back from the front bumper; doorLen = front-door leaf
  // length (a coupe like the M4 has one long door, hatchbacks/estates shorter front doors).
  vehicles: [
    { name: "Škoda Scala",       l: 4.36, w: 1.79, turn: 10.4, bay: "carport", col: "#3a72b8", cx: 23.525, noseZ: 20.0, hinge: 1.65, doorLen: 1.00 },
    { name: "Audi A6 allroad",   l: 4.95, w: 1.90, turn: 12.1, bay: "carport", col: "#b3a06e", cx: 26.12, noseZ: 20.0, hinge: 1.80, doorLen: 1.05 },
    { name: "BMW M4 F82",        l: 4.67, w: 1.87, turn: 11.9, bay: "garage",  col: "#0f5aa8", cx: 30.7,  noseZ: 20.95, reversed: true, hinge: 2.00, doorLen: 1.35 }, // reverse-parked (low coupe) squarely in the 5 m door
    { name: "Yamaha Ténéré 700", l: 2.37, w: 0.91, turn: 5.0,  bay: "garage",  col: "#462482", cx: 33.1,  noseZ: 20.95, moto: true }
  ],
  gardenRoutes: [],
  gardenReserves: [{"id":"Eastern utilities: verify extent","kind":"rect","x":38,"y":19,"w":5,"d":7,"type":"reserve"},{"id":"Low ground: drainage investigation","kind":"rect","x":37.8,"y":0.2,"w":4.1,"d":5.8,"type":"reserve"}],
  elements: [
    {id:'dryWood',name:'Dřevník na suché dřevo u vstupu',meta:{height:1.55},parts:[{kind:'rect',x:20.61,y:19.52,w:.45,d:1.35,fill:'#85674e'}]},
    {id:'freshWood',name:'Dřevník na čerstvé dřevo u ohniště',meta:{height:1.75},parts:[{kind:'rect',x:30.3,y:1.55,w:2.4,d:.85,fill:'#967454'}]},
    {id:'diningSteps',name:'Long oak sitting steps to the dining terrace',meta:{steps:2,rise:.25,going:.7,topBpv:397,material:'oak'},parts:[{kind:'rect',x:23.58,y:14.25,w:1.4,d:3.9,fill:'#9a7350'},{kind:'rect',role:'circulation',x:24.98,y:14.25,w:3.10,d:3.9,fill:'#b7b09c',opacity:.2}]},
    {id:'northGravelDrifts',name:'North gravel perennials',meta:{plant:'perennials',palette:'bedTerrace',maxHeight:.65},parts:[{kind:'rect',x:10.8,y:3,w:10,d:1.4,fill:'#b7b09c',opacity:.4}]},
    {id:'eastGravelDrifts',name:'East gravel perennials',meta:{plant:'perennials',palette:'prairieIsland',maxHeight:.8},parts:[{kind:'polygon',points:[[23,6.6],[27.8,6.6],[29,9.3],[29.5,10.7],[26.8,11],[24.8,9.5]],fill:'#b7b09c',opacity:.4},{kind:'polygon',points:[[25.5,14],[26.2,15],[27,17],[26.8,18],[25,17.5],[24.8,15.2]],fill:'#b7b09c',opacity:.4}]},
    {id:'southGravelDrifts',name:'South gravel perennials',meta:{plant:'perennials',palette:'bedTerrace',maxHeight:.65},parts:[{kind:'polygon',points:[[10,28.6],[13,28.3],[16.5,28.7],[19.5,29.3],[18,30.5],[14,30.1],[10,30.5]],fill:'#b7b09c',opacity:.4}]},
    {id:'heatPumpService',name:'Rovná servisní odbočka k tepelnému čerpadlu',short:'Servis TČ',meta:{grading:{relativeLevel:-.55}},parts:[{kind:'rect',x:17.125,y:26.7,w:4.155,d:.6,fill:'#c8c2b0',opacity:.65,stroke:'#77715f',sw:.7},{kind:'text',x:19.3,y:27.15,text:'servis TČ',cls:'lbl-sm'}]},
    {id:'heatPumpPad',name:'Základ pod venkovní jednotkou TČ',short:'Základ TČ',parts:[{kind:'rect',x:17.125,y:26.7,w:1.15,d:.6,fill:'#8d8a84',opacity:.9,stroke:'#666',sw:.7}]},
    {id:'westDrainageStrip',name:'Snížený pás zeleně kolem západní terasy',short:'Západní průleh',meta:{plant:'perennials',palette:'bedTerrace',maxHeight:.45,grading:{relativeLevel:-.1,coveredCrossings:[]}},parts:[
      {kind:'rect',x:8.48,y:6.43,w:1,d:20.75,grading:{relativeLevel:-.1,fallZ:.05/9.75,zStart:7.18,zEnd:16.93,bankSlope:1.2},fill:'#8fa05a',opacity:.5,stroke:'#6a7a3a',sw:.8},
      {kind:'rect',x:8.73,y:6.43,w:1.16,d:.75,grading:{relativeLevel:-.1,fallX:-.075,xStart:8.98,minimumSurface:true},fill:'#8fa05a',opacity:.5,stroke:'#6a7a3a',sw:.8},
      {kind:'rect',x:9.48,y:26.43,w:1,d:.75,grading:{relativeLevel:-.05,fallX:-.1,minimumSurface:true},fill:'#8fa05a',opacity:.5,stroke:'#6a7a3a',sw:.8}
    ]},
    {id:'arrivalStrip',name:'Kvetoucí pás podél jižní hranice příjezdu',meta:{palette:'arrivalStrip',plant:'perennials',maxHeight:.9},parts:[{kind:'polygon',points:[[21.4,30.1],[38.9,32.3],[38.9,33.5],[21.4,31.8]],fill:'#8fa05a',opacity:.4,stroke:'#6a7a3a',sw:1}]},
    {id:'tankCover',name:'Nízká zeleň nad nádrží: mocnost zeminy a zatížení k ověření',meta:{plant:'perennials',utilityCover:true,maxHeight:.25},parts:[{kind:'polygon',points:[[35.63,16.7],[38.63,16.7],[38.63,20.2],[35.63,20.2]],fill:'#8fa05a',opacity:.4,stroke:'#6a7a3a',sw:1}]},
    {id:'dressingNorthShrubs',name:'Stálezelená výsadba před šatnou',meta:{plant:'shrubs',leafHabit:'evergreen',proposal:true},parts:[
      {kind:'circle',cx:12.8,cy:2.4,r:1.55,fill:'#496748'},
      {kind:'circle',cx:15.1,cy:2.1,r:1.65,fill:'#496748'},
      {kind:'circle',cx:17.1,cy:2.4,r:1.6,fill:'#496748'}
    ]},
    {id:'westEvergreenShrubs',name:'Stálezelená výsadba podél západní hranice',meta:{plant:'shrubs',leafHabit:'evergreen',proposal:true},parts:[
      {kind:'circle',cx:.5,cy:9.6,r:1.15,fill:'#496748'},
      {kind:'circle',cx:1.05,cy:11.1,r:1.2,fill:'#496748'},
      {kind:'circle',cx:.45,cy:12.8,r:1.2,fill:'#496748'},
      {kind:'circle',cx:.95,cy:14.5,r:1.25,fill:'#496748'},
      {kind:'circle',cx:.55,cy:16.1,r:1.3,fill:'#496748'},
      {kind:'circle',cx:1.25,cy:17.4,r:1.35,fill:'#496748'},
      {kind:'circle',cx:.9,cy:18.9,r:1.3,fill:'#496748'},
      {kind:'circle',cx:1.35,cy:20.4,r:1.35,fill:'#496748'},
      {kind:'circle',cx:.9,cy:21.8,r:1.2,fill:'#496748'}
    ]},
    {id:'officeViewBorder',name:'Kvetoucí výsadba před pracovnou',meta:{palette:'prairieIsland',plant:'perennials',maxHeight:.8},parts:[{kind:'polygon',points:[[4.4,20],[5.8,19.7],[7.2,20],[7.6,21.4],[7.2,22.3],[5.1,22.5],[4.4,21.6]],fill:'#8fa05a',opacity:.4,stroke:'#6a7a3a',sw:1}]},
    {"id":"westBackbone","name":"Západní doprovodná výsadba","meta":{"palette":"saunaBed","plant":"mixed"},"parts":[{"kind":"polygon","points":[[-0.9,1],[1.7,1],[1.7,6.6],[1.7,12.5],[1.6,15.5],[1.5,21.7],[0.2,22],[-0.9,12]],"fill":"#8fa05a","opacity":0.4,"stroke":"#6a7a3a","sw":1}]},
    {"id":"productiveBorder","name":"Výsadba u užitkové zahrady","meta":{"palette":"prairieIsland","plant":"mixed"},"parts":[{"kind":"polygon","points":[[2.1,8.8],[5,8.5],[9,8.8],[9,9.5],[5.2,9.4],[2.1,9.5]],"fill":"#8fa05a","opacity":0.4,"stroke":"#6a7a3a","sw":1}]},
    {"id":"quietGardenBorder","name":"Květiny k řezu u užitkové zahrady","meta":{"palette":"prairieIsland","plant":"perennials","purpose":"cutting-bed","selectedFlowers":"cutting-daisies"},"parts":[{"kind":"polygon","points":[[1.5,16.3],[3.3,16.3],[6.6,16.6],[8.1,17.4],[7.7,17.8],[6.2,17.3],[3.5,17.2],[2.3,18],[2.5,20.5],[5,21.3],[7,20.8],[8.2,21.5],[6,22],[1.5,21.7]],"fill":"#8fa05a","opacity":0.4,"stroke":"#6a7a3a","sw":1}]},
    {"id":"eastGatheringBorder","name":"Výsadba u ohniště","meta":{"palette":"pondFringe","plant":"mixed","selectedFlowers":"daisy-drifts"},"parts":[{"kind":"polygon","points":[[22.5,0.8],[36.8,0.3],[37.4,6.5],[41.6,6.5],[41.86875,10.8],[32.4,10.8],[32.4,5.2],[28,5],[24,6],[22.6,4]],"fill":"#8fa05a","opacity":0.4,"stroke":"#6a7a3a","sw":1}]},
    {"id":"terraceFrontage","name":"Nízká výsadba před terasou","meta":{"palette":"bedTerrace","plant":"perennials","maxHeight":0.65},"parts":[{"kind":"polygon","points":[[23.98,13],[24.58,13.4],[24.58,14.1],[23.58,14.1],[23.58,13.4]],"fill":"#8fa05a","opacity":0.4,"stroke":"#6a7a3a","sw":1}]},
    {
      id: "house",
      name: "Dům 10,8 × 19,25 m",
      fixed: true,
      meta: { bbox: [10.48, 7.18, 21.28, 26.43], coreX: [14.93, 21.28], atrium: [10.48, 15.93, 14.93, 19.18], eNotch: [20.58, 11.58, 21.28, 22.53] },
      parts: [
        { kind: "polygon", points: [[10.48, 7.18], [21.28, 7.18], [21.28, 11.58], [20.58, 11.58], [20.58, 22.53], [21.28, 22.53], [21.28, 26.43], [10.48, 26.43], [10.48, 19.18], [14.93, 19.18], [14.93, 15.93], [10.48, 15.93]], fill: "#d4b896", opacity: 0.95, stroke: "#7a5e3e", sw: 2.5 },
        { kind: "text", x: 18.03, y: 17.78, text: "DŮM", cls: "lbl", size: 20, weight: 700 },
        { kind: "text", x: 18.03, y: 19.06, text: "10.8 × 19.25 m", cls: "lbl" }
      ]
    },
    {
      id: "westTerrace",
      name: "Západní terasa: atrium a chodník šířky 1 m",
      short: "Západní terasa",
      // The rects are the level grading outline. westDeck covers part of it; the rest of the atrium is lawn.
      parts: [
        { kind: "rect", x: 9.48, y: 7.18, w: 1, d: 19.25, fill: "#9cc27a", opacity: 0.45, stroke: "#6a7a3a", sw: 0.8 },
        { kind: "rect", x: 10.48, y: 15.93, w: 4.45, d: 3.25, fill: "#9cc27a", opacity: 0.45, stroke: "#6a7a3a", sw: 0.8 },
        { kind: "text", x: 11.9, y: 17.1, text: "atrium", cls: "lbl-sm" }
      ]
    },
    {
      id: "atriumBeds",
      name: "Trvalky u fasády v atriu",
      short: "Záhony v atriu",
      meta: { palette: "bedTerrace", plant: "perennials", maxHeight: 0.65 },
      parts: [
        { kind: "polygon", points: [[10.48, 15.93], [13.33, 15.93], [13.33, 16.5], [12.4, 16.75], [11.4, 16.6], [10.48, 16.5]], fill: "#8fa05a", opacity: 0.4, stroke: "#6a7a3a", sw: 1 },
        { kind: "polygon", points: [[10.48, 19.18], [10.48, 18.95], [11.6, 18.75], [12.5, 18.6], [13.33, 18.75], [13.33, 19.18]], fill: "#8fa05a", opacity: 0.4, stroke: "#6a7a3a", sw: 1 }
      ]
    },
    {
      id: "westDeck",
      name: "Západní paluba Twinson: chodník 1 m a atrium 3,25 × 1,6 m",
      short: "Západní paluba",
      parts: [
        { kind: "rect", x: 9.48, y: 7.18, w: 1, d: 8.75, fill: "#c4a68e", opacity: 0.85, stroke: "#5a3e25", sw: 0.8 },
        { kind: "rect", x: 9.48, y: 19.18, w: 1, d: 7.25, fill: "#c4a68e", opacity: 0.85, stroke: "#5a3e25", sw: 0.8 },
        { kind: "rect", x: 13.33, y: 15.93, w: 1.6, d: 3.25, fill: "#c4a68e", opacity: 0.85, stroke: "#5a3e25", sw: 0.8 }
      ]
    },
    {
      id: "eastTerrace",
      name: "Východní terasa 3 × 7,65 m",
      meta: {retainedSoil:{x0:23.58,x1:24.48,z0:18.43,z1:19.23,levelOffset:0,northBlend:2,wallWidth:.2,eastBankSlope:.25,southBankSlope:.58}},
      parts: [
        { kind: "rect", x: 20.58, y: 11.58, w: 3, d: 7.65, fill: "#c4a68e", opacity: 0.85, stroke: "#5a3e25", sw: 1.2 },
        { kind: "text", x: 22.08, y: 16.39, text: "východní terasa", cls: "lbl-w" },
        { kind: "text", x: 22.08, y: 17.28, text: "(E.02)", cls: "lbl-sm-w" },
        { kind: "text", x: 22.08, y: 17.6, text: "3 × 7.65 m", cls: "dim", fill: "#fff" }
      ]
    },
    {
      id: "saunaPath",
      name: "Výškové propojení domu a sauny",
      meta: { grading: { x0: 7.3, x1: 10.8, z0: 3.3, z1: 5.7, blend: 1.35, landingOffset: -.05, fallX: -.165, fallZ: -.012 } },
      parts: [
        {kind: "rect", role: "saunaLanding", x: 2.875, y: 4.398663694038809, w: 4.425, d: 1.29, fill: "#cdc1ad", opacity: 0.7},
        ...saunaPlanks()
      ]
    },
    {
      id: "carport",
      name: "Přístřešek pro auta 6,35 × 7,05 m",
      fixed: true,
      parts: [
        { kind: "rect", x: 21.28, y: 19.4, w: 6.35, d: 7.05, fill: "#bdbdbd", opacity: 0.5, stroke: "#888", sw: 1.2, dash: "4,3" },
        { kind: "text", x: 24.44, y: 23, text: "přístřešek", cls: "lbl-sm" },
        { kind: "text", x: 24.44, y: 24.33, text: "6.35 × 7.05 m", cls: "dim" }
      ]
    },
    {
      id: "garage",
      name: "Garáž 6,50 × 7,05 m",
      fixed: true,
      // interior openings: from/w in plot meters along the wall (x for N/S walls, y for W/E),
      // h = clear height above the interior floor slab
      meta: { wallT: 0.25, workbench: { d: 0.75, h: 0.9 }, openings: [
        { wall: "S", from: 28.38, w: 5, h: 2.05, kind: "gate" },
        { wall: "W", from: 21.13, w: 0.9, h: 2.15, kind: "door" }
      ] },
      parts: [
        { kind: "rect", x: 27.63, y: 19.38, w: 6.5, d: 7.05, fill: "#888", opacity: 0.88, stroke: "#3a3a3a", sw: 2 },
        { kind: "rect", x: 28.38, y: 26.26, w: 5, d: 0.33, fill: "#222" },
        { kind: "rect", x: 27.5, y: 21.13, w: 0.26, d: 0.9, fill: "#222" },
        { kind: "text", x: 30.88, y: 22.67, text: "GARÁŽ", cls: "lbl-w", size: 14, weight: 700 },
        { kind: "text", x: 30.88, y: 23.67, text: "6.50 × 7.05 m", cls: "dim", fill: "#fff" }
      ]
    },
    {
      id: "driveway",
      name: "Příjezd a parkování",
      meta: {apron: {x: 21.28, y: 26.43, w: 12.85, d: 4}},
      parts: [
        { kind: "polygon", points: [[21.28,19.4],[27.63,19.4],[27.63,26.43],[34.13,26.43],[43.070913189862225,28.47633723662397],[42.62589441523663,32.451504942549185],[34.13,30.43],[21.28,30.43]], fill: "#cccccc", opacity: 0.55 },
        { kind: "text", x: 30.83, y: 28.33, text: "příjezd", cls: "lbl-sm" },
        { kind: "text", x: 30.83, y: 29.17, text: "rovina / sjezd k bráně", cls: "dim" }
      ]
    },
    {
      id: "gate",
      name: "Brána z tahokovu: světlá šířka 4 m",
      parts: [
        { kind: "line", x1: 43.070913189862225, y1: 28.47633723662397, x2: 42.62589441523663, y2: 32.451504942549185, stroke: "#3a3a3a", sw: 6, cap: "round" },
        { kind: "text", x: 43.7, y: 30, text: "BRÁNA", cls: "lbl-sm", weight: 700, anchor: "start" },
        { kind: "text", x: 43.7, y: 30.78, text: "průjezd 4,0 m", cls: "dim", anchor: "start" }
      ]
    },
    {
      id: "binStore",
      name: "Box na popelnice 1,41 × 0,82 m",
      short: "Popelnice",
      parts: [
        { kind: "rect", x: 40, y: 32.4, w: 0.82, d: 1.41, clipToPlot: true, fill: "#5a5e64", opacity: 0.92, stroke: "#33363a", sw: 1 },
        { kind: "text", x: 39.9, y: 33.3, text: "popelnice", cls: "lbl-sm", fill: "#333", anchor: "end" }
      ]
    },
    {
      id: "rainTank",
      name: "Podzemní dešťová nádrž 8–10 m³",
      meta: {capacityRangeM3: [8, 10], source: "Projekt C.4, 09/2026: 2 m od východní stěny garáže; severojižní poloha a délka odměřeny z výkresu", positionApproximate: true, accessCover: {x:37.13,z:17.8}},
      parts: [
        { kind: "rect", x: 36.13, y: 17.2, w: 2, d: 2.5, fill: "#3a7ab8", opacity: 0.35, stroke: "#1f3a5f", sw: 1.5, dash: "4,3" },
        { kind: "text", x: 37.13, y: 18.25, text: "dešťová nádrž", cls: "lbl-sm", weight: 700 },
        { kind: "text", x: 37.13, y: 19, text: "8–10 m³", cls: "dim" }
      ]
    },
    {
      id: "sewerInspection",
      name: "Kanalizační šachta DN400 · poloha orientační",
      meta: {source: "Projekt C.3, 06/2024: stávající kanalizační revizní šachta DN400; poloha odměřena z výkresu", positionApproximate: true, nominalDiameterMm: 400, coverSchematic: true},
      parts: [
        {kind: "circle", cx: 42.1, cy: 29.0, r: .20, fill: "#444444", stroke: "#222222", sw: 1.2},
        {kind: "text", x: 41.6, y: 31.8, text: "kanalizační šachta DN400", cls: "lbl-sm", anchor: "end"}
      ]
    },
    {
      id: "waterSource",
      name: "Vodovodní šachta — poklop dle upřesnění vlastníka",
      parts: [
        {kind: "circle", cx: 41.25, cy: 23.45, r: .45, fill: "#444444", stroke: "#222222", sw: 1.2},
        {kind: "text", x: 41.25, y: 24.5, text: "vodovodní šachta", cls: "lbl-sm"}
      ]
    },

    {
      id: "firePit",
      name: "Ohniště ø 1 m a mlatové posezení ø 8 m",
      meta: {grading: {level: 1.865, fallX: -.015, surfaceOffset: 0.092}},
      parts: [
        {kind: "circle", cx: 31.5, cy: 6.5, r: 4, fill: "none", stroke: "#8a7a5a", sw: 1, dash: "5, 4"},
        {kind: "circle", cx: 31.5, cy: 6.5, r: 0.5, fill: "#a75e36", opacity: 0.85, stroke: "#693e28", sw: 1},
        {kind: "circle", cx: 31.5, cy: 6.5, r: 0.496, fill: "#514d45", opacity: 0.9},
        {kind: "text", x: 31.5, y: 10.9, text: "ohniště ø 1 m · mlat ø 8 m", cls: "lbl-sm", fill: "#5a4828"}
      ]
    },
    {
      id: "northTrees",
      name: "Stromy u posezení",
      parts: [
        {kind: "circle", cx: 24.7, cy: 3.6, r: 0.5, canopyRadius: 2, fill: "#4d7a4d"},
        {kind: "circle", cx: 34.8, cy: 3.1, r: 0.5, canopyRadius: 2, fill: "#4d7a4d"},
        {kind: "circle", cx: 29.8, cy: 2.5, r: 0.5, canopyRadius: 1.7, fill: "#4d7a4d"},
        {kind: "circle", cx: 0.25, cy: 4.4, r: 0.5, canopyRadius: 1.2, form: "evergreen", fill: "#4d7a4d"},
        {kind: "circle", cx: .55, cy: 10.3, r: .5, canopyRadius: 1, form: "evergreen", fill: "#426544"},
        {kind: "circle", cx: .7, cy: 16.8, r: .5, canopyRadius: 1.1, form: "evergreen", fill: "#426544"},
        {kind: "circle", cx: .7, cy: 21.1, r: .5, canopyRadius: 1, form: "evergreen", fill: "#426544"},
        {kind: "circle", cx: 15, cy: 3.8, r: .5, canopyRadius: .9, form: "multistem", fill: "#567447"},
        {kind: "circle", cx: 14.6, cy: 1.5, r: .5, canopyRadius: 1, form: "evergreen", fill: "#426544"},
        {kind: "circle", cx: 2.8, cy: 18.2, r: 0.5, canopyRadius: 1.3, fill: "#4d7a4d"},
        {kind: "circle", cx: 6, cy: 20.8, r: 0.5, canopyRadius: 1.1, form:'multistem', fill: "#4d7a4d"}
      ]
    },
    {
      id: "eastTrees",
      name: "Stromy u jezírka",
      parts: [
        {kind: "circle", cx: 40.2, cy: 14, r: 0.5, canopyRadius: 1.8, fill: "#4d7a4d"},
        {kind: "circle", cx: 39.5, cy: 8, r: 0.5, canopyRadius: 1.5, form: "evergreen", fill: "#4d7a4d"},
        {kind: "circle", cx: 41, cy: 10.6, r: 0.5, canopyRadius: 1.3, fill: "#4d7a4d"}
      ]
    },
    {
      id: "sauna",
      name: SAUNA_BUILDING_NAME,
      parts: [
        {kind: "rect", x: 4.538, y: 1.988663694038809, w: 2.762, d: 2.41, fill: "#8b6f47", opacity: 0.9, stroke: "#5a3e25", sw: 1.2},
        {kind: "text", x: 5.9, y: 3.038663694038809, text: "SAUNA", cls: "lbl-w"},
      ]
    },
    {
      id: "saunaStore",
      name: SAUNA_BUILDING_NAME,
      parts: [
        {kind: "rect", x: 2.875, y: 1.988663694038809, w: 1.663, d: 2.41, fill: "#8b6f47", opacity: 0.9, stroke: "#5a3e25", sw: 1},
        {kind: "text", x: 3.7, y: 3.038663694038809, text: "SKLAD", cls: "lbl-w"},
        {kind: "text", x: 5.1, y: 5.088663694038809, text: "4,425 × 2,41 m celkem", cls: "dim"}
      ]
    },
    {
      id: "toolStore",
      name: "Box na nářadí a sekačku 1,905 × 1,09 m",
      short: "Nářadí",
      parts: [
        { kind: "rect", x: 0.25, y: 0.7, w: 1.905, d: 1.09, clipToPlot: true, fill: "#5a5e64", opacity: 0.92, stroke: "#33363a", sw: 1 },
        { kind: "text", x: 1.2, y: 1.4, text: "sekačka", cls: "lbl-sm", fill: "#fff" }
      ]
    },
    {
      id: "pergola",
      name: "Markýza u garáže",
      meta: {grading: {level: 1.865, blend: 1.2}},
      parts: [
        {kind: "rect", x: 27.88, y: 15.38, w: 6, d: 4, fill: "#c8a878", opacity: 0.55, stroke: "#7a5e3e", sw: 1.5, dash: "6, 3"},
        {kind: "rect", role: "paving", x: 28.08, y: 15.58, w: 5.6, d: 3.6, fill: "#d8d2c8", opacity: 0.9},
        {kind: "rect", role: "table", x: 29.7, y: 16.83, w: 2.4, d: 1.1, fill: "#d9d3c7"},
        {kind: "text", x: 30.88, y: 17.24, text: "markýza", cls: "lbl"},
        {kind: "text", x: 30.88, y: 17.98, text: "6 × 4 m", cls: "dim"},
        {kind: "text", x: 30.88, y: 18.88, text: "společné posezení", cls: "lbl-sm", fill: "#5a4828"}
      ]
    },
    {
      id: "raisedBedsPad",
      name: "Užitková zahrada: plocha záhonů 4,2 × 6,2 m",
      meta: {grading: {level: 2.905, blend: 1, bankSlope: .48}},
      parts: [
        {kind: "rect", x: 1.4, y: 10.1, w: 4.2, d: 6.2, fill: "#c8c2b0", opacity: 0.55, stroke: "#9a9074", sw: 1}
      ]
    },
    {
      id: "raisedBed1",
      name: "Vyvýšený záhon 1 (1 × 2 m)",
      parts: [
        {kind: "rect", x: 2, y: 10.7, w: 1, d: 2, fill: "#7a5a3a", opacity: 0.78},
        {kind: "text", x: 2.5, y: 11.7, text: "záhon 1", cls: "lbl-sm-w", rotate: -90}
      ]
    },
    {
      id: "raisedBed2",
      name: "Vyvýšený záhon 2 (1 × 2 m)",
      parts: [
        {kind: "rect", x: 4, y: 10.7, w: 1, d: 2, fill: "#7a5a3a", opacity: 0.78},
        {kind: "text", x: 4.5, y: 11.7, text: "záhon 2", cls: "lbl-sm-w", rotate: -90}
      ]
    },
    {
      id: "raisedBed3",
      name: "Vyvýšený záhon 3 (1 × 2 m)",
      parts: [
        {kind: "rect", x: 2, y: 13.7, w: 1, d: 2, fill: "#7a5a3a", opacity: 0.78},
        {kind: "text", x: 2.5, y: 14.7, text: "záhon 3", cls: "lbl-sm-w", rotate: -90}
      ]
    },
    {
      id: "raisedBed4",
      name: "Vyvýšený záhon 4 (1 × 2 m)",
      parts: [
        {kind: "rect", x: 4, y: 13.7, w: 1, d: 2, fill: "#7a5a3a", opacity: 0.78},
        {kind: "text", x: 4.5, y: 14.7, text: "záhon 4", cls: "lbl-sm-w", rotate: -90},
        {kind: "text", x: 1.4, y: 16.7, text: "4× záhon 1 × 2 m, výška 0,6 m", cls: "dim", anchor: "start"}
      ]
    },
    {
      id: "orchardMeadow",
      name: "Orchard with gravel and perennials",
      meta: {plant: "perennials", selectedFlowers: "meadow-daisies"},
      parts: [
        {kind: "polygon", points: [[1.5,23],[8.7,23],[8.7,29.6],[3.2,29.6],[3.2,27.5],[1.5,27.5]], fill: "#b5c98a", opacity: 0.35}
      ]
    },
    {
      id: "specimenMaple",
      name: "Solitérní javor",
      meta: {species: "Acer × freemanii"},
      parts: [{kind: "circle", cx: 36.4, cy: 13.2, r: .35, canopyRadius: 2, fill: "#618447"}]
    },
    {
      id: "orchard",
      name: "Ovocné stromy",
      parts: [
        {kind: "circle", cx: 3, cy: 25, r: 0.5, canopyRadius: 1.7, fill: "#4d7a4d"},
        {kind: "circle", cx: 6.8, cy: 27, r: 0.5, canopyRadius: 1.7, fill: "#4d7a4d"},
        {kind: "circle", cx: 2.4, cy: 27.0, r: .5, canopyRadius: 1, fill: "#4d7a4d"},
        {kind: "circle", cx: 4.4, cy: 28.6, r: .5, canopyRadius: 1.1, fill: "#4d7a4d"}
      ]
    },
    {
      id: "greenhouse",
      name: "Skleník 2 × 2 m (návrh)",
      short: "Skleník",
      meta: {entrancePadDepth: .15, grading: {finishedLevel: 2.965}},
      parts: [
        {kind: "rect", x: 1.5, y: 7.1, w: 2, d: 2, clipToPlot: true, fill: "#cfe8ef", opacity: 0.8, stroke: "#5f93a8", sw: 1.2},
        {kind: "text", x: 2.5, y: 8.1, text: "skleník", cls: "lbl-sm", fill: "#245a6a", rotate: -90}
      ]
    },
    {
      id: "compost",
      name: "Kompostér 2 × 1 m",
      short: "Kompostér",
      parts: [
        {kind: "rect", x: -1.25, y: 0.7, w: 1, d: 2, clipToPlot: true, fill: "#6a4a2a", opacity: 0.6, stroke: "#4a3218", sw: 1},
        {kind: "text", x: -0.75, y: 1.85, text: "kompost", cls: "lbl-sm", fill: "#fff"}
      ]
    },






    {
      id: "atriumPots",
      name: "Nádoba na palubě v atriu",
      short: "Nádoba v atriu",
      meta: { plant: "shrubs" },
      parts: [
        { kind: "circle", cx: 14.58, cy: 18.78, r: 0.35, fill: "#6a8e5a", opacity: 0.8 }
      ]
    },
    {
      id: "northPassage",
      name: "Průchod na severní a západní straně domu",
      short: "Severní průchod",
      meta: { circulation: true },
      parts: [
        { kind: "rect", x: 9.48, y: 5.53, w: 12.3, d: 1.2, fill: "#b4c69e", opacity: 0.15, stroke: "#6a7a3a", sw: 1, dash: "5,3" },
        { kind: "rect", x: 9.48, y: 5.53, w: 1.02, d: 1.65, fill: "#b4c69e", opacity: 0.15 },
        { kind: "text", cls: "lbl-sm", fill: "#3a5a28", x: 16, y: 6.3, text: "průchod: ponechat volný" }
      ]
    },


    {
      id: "facadeClimbers",
      name: "Popínavé rostliny na garáži a v atriu",
      short: "Popínavé rostliny",
      parts: [
        { kind: "rect", x: 34.86, y: 19.6, w: 0.25, d: 6.6, fill: "#5a8a4a", opacity: 0.85 },
        { kind: "rect", x: 10.7, y: 15.98, w: 3.9, d: 0.25, fill: "#5a8a4a", opacity: 0.85 },
        { kind: "rect", x: 10.7, y: 18.95, w: 3.9, d: 0.25, fill: "#5a8a4a", opacity: 0.85 }
      ]
    },
    {
      id: "zasivarna",
      name: "Červená lavička HAY Palissade",
      short: "Zašívárna",
      meta: { padBpv: 398.0 },
      parts: [
        {kind: "rect", x: 2.0, y: 28.4, w: 1.28, d: 0.7, fill: "#91463e", stroke: "#8a2a1e", sw: 0.8},
        {kind: "text", x: 2.64, y: 28.15, text: "zašívárna", cls: "lbl-sm", fill: "#8a2a1e"}
      ]
    },

    {
      id: "eastParking",
      name: "Parkovací a mycí stání: štěrk v geobuňkách",
      short: "Stání u garáže",
      meta: {surface: "geocellGravel"},
      parts: [
        {kind: "polygon", points: [[35.2,20.4],[38.2,20.4],[38.2,27.36],[35.2,26.67]], fill: "#c9c3b4", opacity: 0.85, stroke: "#8d8471", sw: 1},
        {kind: "text", x: 36.7, y: 23.4, text: "stání · geobuňky", cls: "lbl-sm"}
      ]
    },
    {
      id: "atriumSteps",
      name: "Dubové sedací schody mezi atriem a západní zahradou",
      short: "Sedací schody",
      meta: {steps: 2, rise: .3, going: .7, topBpv: 397.5, descends: "E", cheekWall: .4},
      parts: [
        {kind: "rect", x: 7.08, y: 15.6, w: 1.4, d: 3.9, fill: "#a77d4f", opacity: 0.95, stroke: "#5a3e25", sw: 1},
        {kind: "rect", role: "cheekWall", x: 7.08, y: 15.2, w: 1.4, d: .4, fill: "#8d877c", stroke: "#55524b", sw: .8},
        {kind: "rect", role: "cheekWall", x: 7.08, y: 19.5, w: 1.4, d: .4, fill: "#8d877c", stroke: "#55524b", sw: .8},
        {kind: "rect", role: "cheekWall", x: 7.98, y: 7.3, w: .4, d: 7.9, fill: "#8d877c"},
        {kind: "rect", role: "cheekWall", x: 7.98, y: 19.9, w: .4, d: 7.27, fill: "#8d877c"},
        {kind: "rect", role: "circulation", x: 8.48, y: 15.6, w: 2, d: 3.9, fill: "#b7b09c", opacity: .2}
      ]
    },
    {
      id: "gardenSpots",
      name: "Bodové osvětlení stromů",
      short: "Bodová světla",
      meta: { light: "spot" },
      parts: [
        { kind: "circle", cx: 9, cy: 27, r: 0.22, target: [6.8, 27], fill: "#ffd54a", stroke: "#8a6a1a", sw: 0.8 },
        { kind: "circle", cx: 9, cy: 27, r: 0.07, fill: "#8a6a1a" },
        { kind: "circle", cx: 34.6, cy: 12.4, r: 0.22, target: [36.4, 13.2], fill: "#ffd54a", stroke: "#8a6a1a", sw: 0.8 },
        { kind: "circle", cx: 34.6, cy: 12.4, r: 0.07, fill: "#8a6a1a" }
      ]
    }
  ]
};

function setbackFoot([x,y], [ax,ay], [bx,by]) {
  const dx = bx - ax, dy = by - ay;
  const t = ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy);
  return [ax + t * dx, ay + t * dy].map(v => Math.round(v * 100) / 100);
}

{
  const [nw, ne, east, , , sw] = GARDEN.plot.vertices;
  const [west, , , south] = GARDEN.elements.find(e => e.id === "house").meta.bbox;
  const garage = GARDEN.elements.find(e => e.id === "garage").parts.find(p => p.kind === "rect");
  const houseCorner = [west, south], garageCorner = [garage.x + garage.w, garage.y];
  GARDEN.setbacks = [
    { from: [10.5, 0], to: [10.5, 7.17], label: "7.18 m", at: [10.83, 3.78], anchor: "start" },
    { from: setbackFoot(houseCorner, sw, nw), to: houseCorner, label: "10.48 m", at: [5.72, 26.17], anchor: "middle" },
    { from: [10.5, 26.44], to: [9.89, 31.44], label: "5.05 m", at: [11.11, 29.17], anchor: "start" },
    { from: garageCorner, to: setbackFoot(garageCorner, ne, east), label: "9.35 m", at: [41.25, 17.95], anchor: "middle" }
  ];
}

if (typeof module !== "undefined") module.exports = { GARDEN };
