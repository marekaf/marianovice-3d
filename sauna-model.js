/* Coordinates are [east, south, height above the shared finished floor], in metres. */
const SaunaModel = (() => {
  function plantingClearances(garden) {
    return garden.elements.filter(e => ['sauna', 'saunaStore', 'saunaPath'].includes(e.id))
      .flatMap(e => e.parts.flatMap(p => {
        if(p.kind==='rect') return [{x:p.x,y:p.y,w:p.w,d:p.d}];
        if(p.role!=='steppingSlab') return [];
        const xs=p.points.map(v=>v[0]),zs=p.points.map(v=>v[1]);
        const x=Math.min(...xs),y=Math.min(...zs);
        return [{x,y,w:Math.max(...xs)-x,d:Math.max(...zs)-y}];
      }));
  }
  function build(garden, floorHeight, groundHeight = () => floorHeight) {
    const rect = id => garden.elements.find(e => e.id === id).parts.find(p => p.kind === 'rect');
    const sauna = rect('sauna'), store = rect('saunaStore');
    const { x, y, w, d } = sauna, sx = store.x, totalWidth = x + w - sx;
    const materials = {
      trim: { color: '#303638', roughness: 0.45, metalness: 0.55 },
      foundation: { color: '#696b65', roughness: 0.88 },
      glass: { color: '#f2f7f5', roughness: 0.025, transmission: 1 },
      stone: { color: '#454845', roughness: 0.95 },
      seat: { color: '#72503b', roughness: 0.88 },
      light: { color: '#f6d5a1', roughness: 0.55, emissive: '#ffd49b', emissiveIntensity: 1.5 },
    };
    for (const axis of ['x', 'y', 'z']) {
      materials['timber_' + axis] = { color: '#c4a078', roughness: 0.7, grain: axis };
      materials['interior_' + axis] = { color: '#d4b58a', roughness: 0.65, grain: axis };
      for (let i = 0; i < 3; i++) materials[`cedar_${axis}_${i}`] = {
        color: ['#c7a77f', '#c9aa83', '#c5a57e'][i], roughness: 0.73,
      };
    }
    const parts = [], lights = [], privacyScreens = [];
    let category = 'floor';
    const box = (name, xx, yy, zz, width, depth, height, material, bevel = 0.003) => {
      parts.push({ name, type: 'box', position: [xx + width / 2, yy + depth / 2, zz + height / 2],
        size: [width, depth, height], material, bevel, category });
    };
    const slopeBox = (name, xx, yy, width, depth, north, south, height, material) => {
      parts.push({ name, type: 'mesh', category, material,
        vertices: [[xx,yy,north],[xx+width,yy,north],[xx+width,yy+depth,south],[xx,yy+depth,south],
          [xx,yy,north+height],[xx+width,yy,north+height],[xx+width,yy+depth,south+height],[xx,yy+depth,south+height]],
        faces: [[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]] });
    };
    box('shared_foundation', sx + 0.04, y + 0.04, -0.7, totalWidth - 0.08, d - 0.08, 0.6, 'foundation');
    box('sauna_floor', sx, y, -0.1, totalWidth, d, 0.1, 'interior_x');
    category = 'outdoor';
    const connection = garden.elements.find(e => e.id === 'saunaPath').parts;
    materials.concrete = { color: '#bbb9b3', roughness: .96 };
    const walkSurfaces = connection.filter(p => p.kind === 'rect' || p.role === 'steppingSlab').map((p, i) => {
      const corners=p.points ?? [[p.x,p.y],[p.x+p.w,p.y],[p.x+p.w,p.y+p.d],[p.x,p.y+p.d]];
      const xs=corners.map(v=>v[0]), zs=corners.map(v=>v[1]);
      const x0=Math.min(...xs), x1=Math.max(...xs), z0=Math.min(...zs), z1=Math.max(...zs);
      if (p.role !== 'steppingSlab') return { x0: p.x, z0: p.y, x1, z1, y: floorHeight };
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const fallX = (groundHeight(x1, cz) - groundHeight(x0, cz)) / (x1-x0);
      const fallZ = (groundHeight(cx, z1) - groundHeight(cx, z0)) / (z1-z0);
      const offset = (x, z) => fallX * (x - cx) + fallZ * (z - cz);
      const samples = [];
      for (let ix = 0; ix <= 4; ix++) for (let iz = 0; iz <= 4; iz++) {
        const u=ix/4,v=iz/4;
        const [x,z]=[0,1].map(k=>(1-v)*((1-u)*corners[0][k]+u*corners[1][k])+v*((1-u)*corners[3][k]+u*corners[2][k]));
        samples.push(groundHeight(x, z) - offset(x, z));
      }
      const y = Math.max(...samples) + .012;
      const height = (x, z) => y + offset(x, z);
      const thickness = Math.max(.08, y - Math.min(...samples) + .025);
      const vertices = [-thickness, 0].flatMap(dz => corners.map(([x,z]) => [x,z,height(x,z)-floorHeight+dz]));
      parts.push({name: 'concrete_stepping_slab_' + i, type: 'mesh', category, material: 'concrete', vertices,
        faces: [[0,3,2,1],[4,5,6,7],[0,1,5,4],[1,2,6,5],[2,3,7,6],[3,0,4,7]]});
      return {x0,z0,x1,z1,points:corners,y:height(x0,z0),fallX,fallZ};
    });
    const landing = connection.find(p => p.role === 'saunaLanding');
    if (landing) {
      box('landing_foundation', landing.x + 0.02, landing.y + 0.02, -0.7, landing.w - 0.04, landing.d - 0.04, 0.6, 'foundation');
      for (let i = 0; i < Math.ceil(landing.d / 0.14); i++) {
        const pitch = landing.d / Math.ceil(landing.d / 0.14);
        box(`landing_board_${i}`, landing.x, landing.y + i * pitch, -0.1, landing.w, pitch - 0.005, 0.1, 'timber_x');
      }
    }
    const wall = .16, storeWall = .128, partition = .139, front = y + d;
    const hallX = x + .107, hotX = x + w - wall - 1.506, partitionX = hotX - partition;
    const hallWidth = partitionX - hallX;
    const doorFrom = y + 1.2, doorTo = doorFrom + .67;
    const doors = [
      { name: 'store_door', from: sx + .57, hingeRight: false },
      { name: 'entrance', from: hallX + (hallWidth - .8) / 2, hingeRight: true },
    ];
    category = 'N';
    box('wall_north', sx + .025, y + .025, 0, hotX - sx - .025, storeWall - .025, 2.4, 'interior_x');
    box('wall_hot_north', hotX, y + .025, 0, x + w - hotX - .025, wall - .025, 2.4, 'interior_x');
    category = 'E';
    box('wall_east', x + w - wall, y + wall, 0, wall - .025, d - 2*wall, 2.4, 'interior_y');
    category = 'W';
    box('wall_west', sx + .025, y + storeWall, 0, storeWall - .025, d - 2*storeWall, 2.4, 'interior_y');
    category = 'S';
    const runs = [[sx + .025, doors[0].from], [doors[0].from + .8, doors[1].from], [doors[1].from + .8, hotX]];
    box('wall_hot_front', hotX, front - wall, 0, x + w - hotX - .025, wall - .025, 2.4, 'interior_x');
    for (const [i, [a,b]] of runs.entries())
      box(`wall_front_${i}`, a, front - storeWall, 0, b-a, storeWall-.025, 2.4, 'interior_x');
    for (const {name, from, hingeRight} of doors) {
      box(`wall_${name}_lintel`, from, front-storeWall, 1.96, .8, storeWall-.025, .44, 'interior_x');
      for (const [i, offset] of [0,.77].entries())
        box(`${name}_jamb_${i}`, from+offset, front-.1, 0, .03, .1, 1.96, 'trim');
      box(`${name}_head`, from, front-.1, 1.93, .8, .1, .03, 'trim');
      box(`${name}_leaf`, from+.03, front-.065, .01, .74, .045, 1.92, 'timber_z');
      box(`${name}_handle`, from+(hingeRight ? .09 : .68), front-.02, .92, .03, .02, .16, 'trim');
    }
    const underFascia = 2.35;
    for (let row = 0; row < 24; row++) {
      const z = row * .1, h = Math.min(.096, underFascia - z);
      category = 'N';
      box(`cladding_north_${row}`, sx, y, z, totalWidth, .025, h, `cedar_x_${row%3}`);
      category = 'W';
      box(`cladding_west_${row}`, sx, y+.025, z, .025, d-.05, h, `cedar_y_${row%3}`);
      category = 'E';
      box(`cladding_east_${row}`, x+w-.025, y+.025, z, .025, d-.05, h, `cedar_y_${row%3}`);
      category = 'S';
      for (const [i,[a,b]] of [[sx,doors[0].from],runs[1],[doors[1].from+.8,x+w]].entries())
        box(`cladding_front_${row}_${i}`, a, front-.025, z, b-a, .025, h, `cedar_x_${row%3}`);
      if (z+h>1.96) for (const {name,from} of doors)
        box(`cladding_${name}_${row}`,from,front-.025,Math.max(z,1.96),.8,.025,z+h-Math.max(z,1.96),`cedar_x_${row%3}`);
    }
    privacyScreens.push(
      {name:'wall_north',side:'north',start:[sx,y],end:[hotX,y],bottom:0,top:2.4},
      {name:'wall_west',side:'west',start:[sx,y],end:[sx,front],bottom:0,top:2.4});
    category = 'furniture';
    box('store_partition', x, y+storeWall, 0, hallX-x, d-2*storeWall, 2.4, 'interior_y');
    box('hall_partition_rear', partitionX, y+storeWall, 0, partition, doorFrom-y-storeWall, 2.4, 'interior_y');
    box('hall_partition_front', partitionX, doorTo, 0, partition, front-storeWall-doorTo, 2.4, 'interior_y');
    box('hall_partition_lintel', partitionX, doorFrom, 1.97, partition, doorTo-doorFrom, .43, 'interior_y');
    for(const [i, offset] of [0,.64].entries())
      box(`sauna_door_jamb_${i}`, partitionX, doorFrom+offset, 0, partition, .03, 1.97, 'trim');
    box('sauna_door_glass', partitionX, doorFrom+.03, .01, .008, .61, 1.96, 'glass', 0);
    box('sauna_door_handle', partitionX-.03, doorFrom+.09, .9, .03, .035, .4, 'interior_z');
    category = 'roof';
    box('sauna_ceiling', sx, y, 2.4, totalWidth, d, .06, 'interior_y');
    slopeBox('shared_roof', sx, y, totalWidth, d, 2.46 + d * .02, 2.46, .1, 'trim');
    slopeBox('roof_packing', sx+.04, y+.04, totalWidth-.08, d-.08, 2.46+(d-.04)*.02, 2.46+.04*.02, .01, 'timber_y');
    for (const vertex of parts[parts.length - 1].vertices.slice(0, 4)) vertex[2] = 2.46;
    box('shared_roof_fascia_north', sx, y, 2.35 + d * .02, totalWidth, .04, .24, 'trim');
    box('shared_roof_fascia_south', sx, front-.04, 2.35, totalWidth, .04, .24, 'trim');
    for (const [i, xx] of [sx, x+w-.04].entries()) slopeBox(`shared_roof_fascia_side_${i}`, xx,y+.04,.04,d-.08,
      2.35+(d-.04)*.02,2.35+.04*.02,.24,'trim');
    category = 'furniture';
    const benchX = x + w - wall - 0.6, benchY = y + 0.22;
    const benchSurfaces = [];
    for (const [tier, xx, height] of [["upper", benchX, 0.86], ["lower", benchX - 0.4, 0.43]]) {
      benchSurfaces.push({ name: tier, x: xx, y: benchY, w: 0.6, d: 2, height });
      for (let i = 0; i < 6; i++) box(`bench_${tier}_slat_${i}`, xx + i * 0.1, benchY, height - 0.04, 0.096, 2, 0.04, "interior_y");
      for (const [i, yy] of [benchY + 0.05, benchY + 1.85].entries()) {
        box(`bench_${tier}_support_${i}`, xx, yy, height - 0.12, 0.6, 0.06, 0.08, "interior_x");
        const supports = tier === "upper" ? [[0, xx + 0.03, 0.43]] : [[0, xx + 0.03, 0], [1, xx + 0.51, 0]];
        for (const [j, px, base] of supports) box(`bench_${tier}_leg_${i}_${j}`, px, yy, base, 0.06, 0.06, height - 0.12 - base, "interior_z");
      }
    }
    box("bench_wall_cleat", benchX + 0.54, benchY, 0.74, 0.06, 2, 0.08, "interior_y");
    for (let i = 0; i < 3; i++) box(`bench_backrest_${i}`, x + w - wall - 0.035, benchY, 1.02 + i * 0.14, 0.03, 2, 0.09, 'interior_y');
    box('bench_light', benchX + 0.02, benchY + 0.1, 0.795, 0.025, 1.8, 0.025, 'light');
    const hx = hotX + 0.09, hy = y + 0.29;
    box('heater_hearth', hx - 0.035, hy - 0.035, 0, 0.43, 0.43, 0.025, 'stone');
    box('heater_body', hx, hy, 0.1, 0.36, 0.36, 0.62, 'trim');
    for (const [i, dx, dy] of [[0,0.03,0.03],[1,0.28,0.03],[2,0.03,0.28],[3,0.28,0.28]])
      box(`heater_foot_${i}`, hx + dx, hy + dy, 0.025, 0.05, 0.05, 0.075, 'trim');
    for (let i = 0; i < 9; i++) parts.push({ name: `heater_stone_${i}`, type: 'sphere', material: 'stone', category,
      position: [hx + 0.06 + i % 3 * 0.12, hy + 0.06 + Math.floor(i / 3) * 0.12, 0.73], size: [0.11, 0.11, 0.08] });
    const hallBench = { x: hallX, y: y + 0.2, w: hallWidth, d: 0.45, height: 0.45 };
    for (let i = 0; i < 5; i++) box(`hall_bench_slat_${i}`, hallBench.x, hallBench.y + i * 0.09, 0.41, hallWidth, 0.086, 0.04, "interior_x");
    for (const [i, xx] of [hallBench.x + 0.03, hallBench.x + hallWidth - 0.09].entries()) {
      box(`hall_bench_support_${i}`, xx, hallBench.y, 0.33, 0.06, 0.45, 0.08, "interior_y");
      for (const [j, yy] of [hallBench.y + 0.03, hallBench.y + 0.36].entries()) box(`hall_bench_leg_${i}_${j}`, xx, yy, 0, 0.06, 0.06, 0.33, "interior_z");
    }
    for (let i = 0; i < 3; i++) box(`hall_bench_backrest_${i}`, hallBench.x, hallBench.y, 0.57 + i * 0.11, hallWidth, 0.035, 0.075, "interior_x");
    lights.push({ name: 'sauna_glow', position: [benchX - 0.03, y + 1.1, 1.3], color: '#ffc47c', power: 35, category });
    lights.push({ name: 'hall_glow', position: [hallX + hallWidth / 2, y + 0.6, 2.25], color: '#ffd6a0', power: 15, category });
    return { name: 'Sauna and store', materials, parts, lights, floorHeight, walkSurfaces, privacyScreens, benchSurfaces, hallBench,
      openings: [...doors.map(({name,from}) => ({name,side:'south',y:front,from,to:from+.8,bottom:0,top:1.96})),
        {name:'sauna_door',side:'west',x:partitionX,from:doorFrom,to:doorTo,bottom:0,top:1.97}],
      rooms: { store: {x:sx+storeWall,y:y+storeWall,w:store.w-storeWall,d:d-2*storeWall},
        hall: {x:hallX,y:y+storeWall,w:hallWidth,d:d-2*storeWall},
        sauna: {x:hotX,y:y+wall,w:x+w-wall-hotX,d:d-2*wall} },
      doorSwings: [...doors.map(({name,from,hingeRight}) => ({name,hinge:[from+(hingeRight ? .8 : 0),front],radius:.8,bounds:[from,front,.8,.8]})),
        {name:'sauna_door',hinge:[partitionX,doorTo],radius:.67,bounds:[partitionX-.67,doorFrom,.67,.67]}],
      plantingClearances: plantingClearances(garden) };
  }
  function roofFootprints(garden) {
    const roof = build(garden, 0).parts.find(p => p.name === 'shared_roof');
    return [roof.vertices.slice(0, 4).map(([x, y]) => [x, y])];
  }
  return { build, plantingClearances, roofFootprints };
})();
if (typeof module !== 'undefined') module.exports = { SaunaModel };
