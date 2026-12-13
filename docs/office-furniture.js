const OfficeFurniture = (() => {
  function build(id, { standing = false, shelfLed = true, g8Position = 'rig' } = {}) {
    if (!['1.05', '1.08'].includes(id)) throw new Error(`Unsupported office ${id}`);
    const main = id === '1.05', parts = [], footprints = [], lights = [], notes = [
      'Concept furniture, not a measured fit-out or certified ergonomic specification.',
      'Desk heights and eye levels are proposals to test with the users.',
    ];
    const materials = {
      oak: { color: '#c6a982', roughness: 0.72 }, oakEdge: { color: '#af906b', roughness: 0.76 },
      cashmere: { color: '#b8b2a7', roughness: 0.82 },
      charcoal: { color: '#303634', roughness: 0.48, metalness: 0.48 }, metal: { color: '#858b88', roughness: 0.34, metalness: 0.8 },
      black: { color: '#151d1f', roughness: 0.65 }, screen: { color: '#26434d', roughness: 0.23, emissive: '#203b44', emissiveIntensity: 0.3 },
      linen: { color: '#b6aaa0', roughness: 0.98 }, cushion: { color: '#cbc0ae', roughness: 0.98 },
      chair: { color: '#65736f', roughness: 0.94 }, clay: { color: '#ab7866', roughness: 0.87 },
      leather: { color: '#665247', roughness: 0.55 }, walnut: { color: '#73543d', roughness: 0.72 },
      tray: { color: '#d8d6cb', roughness: 0.76 }, blue: { color: '#4e7b92', roughness: 0.52 },
      red: { color: '#b75e4c', roughness: 0.52 }, yellow: { color: '#cdb06e', roughness: 0.55 },
      green: { color: '#6e8772', roughness: 0.59 }, glass: { color: '#d5e4e3', roughness: 0.08, transmission: 0.8 },
      paper: { color: '#ece7dc', roughness: 0.94 }, light: { color: '#f0d8b0', roughness: 0.5, emissive: '#efcd8d', emissiveIntensity: 0.3 },
      catFur: { color: '#202124', roughness: 1 }, catWhite: { color: '#f1eee8', roughness: 1 },
      catEye: { color: '#77777a', roughness: 1 }, catPink: { color: '#bf8e88', roughness: 0.95 },
      catCollar: { color: '#435451', roughness: 0.9 },
      shelfDiffuser: { color: '#f4f0e8', roughness: 0.5, emissive: '#fff0dc', emissiveIntensity: shelfLed ? 3 : 0 },
    };
    const box = (name, x, z, y, w, d, h, material = 'oak', bevel = 0.004) => parts.push({
      name, type: 'box', position: [x + w / 2, z + d / 2, y + h / 2], size: [w, d, h], material, bevel, category: 'furniture',
    });
    const beam = (name, start, end, width, depth, material = 'charcoal') => parts.push({ name, type: 'beam', start, end, width, depth, material, bevel: 0.003, category: 'furniture' });
    const cylinder = (name, position, radius, height, material = 'charcoal', axis = 'z') => parts.push({ name, type: 'cylinder', position, radiusTop: radius, radiusBottom: radius, height, material, axis, segments: 20, category: 'furniture' });
    const sphere = (name, position, size, material) => parts.push({ name, type: 'sphere', position, size, material, category: 'furniture' });
    const footprint = (name, x, z, w, d) => footprints.push({ name, x0: x, z0: z, x1: x + w, z1: z + d });
    if (main) {
      if (!['rig', 'desk'].includes(g8Position)) throw new Error(`Unknown G8 position ${g8Position}`);
      Object.assign(materials, {
        rigFrame: { color:'#485760', roughness:.5, metalness:.55 },
        rigDeck: { color:'#819198', roughness:.42, metalness:.65 },
        rigSeat: { color:'#42627d', roughness:.93 },
        rigAccent: { color:'#bd5140', roughness:.7 },
        rigMat: { color:'#626b6d', roughness:1 },
      });
      // Layout coordinates are centimetres from the north-west inside corner; model axes are x, south, height.
      const point = ([x, y, z]) => [0.45 + x / 100, 12.45 + y / 100, z / 100];
      const block = (name, x, y, z, w, d, h, material = 'black', bevel = .002) =>
        box(name, .45 + x / 100, 12.45 + y / 100, z / 100, w / 100, d / 100, h / 100, material, bevel);
      const rod = (name, a, b, w, d, material = 'black') => beam(name, point(a), point(b), w / 100, d / 100, material);
      const round = (name, p, r, h, material = 'black', axis = 'z') => cylinder(name, point(p), r / 100, h / 100, material, axis);
      const area = (name, x, y, w, d) => footprint(name, .45 + x / 100, 12.45 + y / 100, w / 100, d / 100);
      const top = standing ? 112 : 74;
      function liftDesk(name, x, w, d, height, columns, footLength, material, y = 0) {
        area(name, x, y, w, d);
        block(`${name}_top`, x, y, height - 2.5, w, d, 2.5, material, .006);
        for (const [i, cx] of columns.entries()) {
          block(`${name}_foot_${i}`, cx - 3.5, y + (d - footLength) / 2, 0, 7, footLength, 2);
          block(`${name}_column_${i}`, cx - 3, y + d / 2 - 3, 2, 6, 6, 43);
          block(`${name}_telescope_${i}`, cx - 2.5, y + d / 2 - 2.5, 43, 5, 5, height - 48, 'metal');
          block(`${name}_bracket_${i}`, cx - 3.5, y + 8, height - 5, 7, d - 16, 2.5);
        }
        block(`${name}_crossbar`, columns[0], y + d / 2 - 2, height - 10, columns[1] - columns[0], 4, 4);
      }
      liftDesk('liftor', 0, 160, 80, top, [20, 140], 67, 'oak');
      liftDesk('autonomous', 160, 135, 74, 74, [163.5, 263.2], 66, 'walnut', 5);
      const monitorBottom = 84 + top - 74;
      block('dell_stand_base', 64, 5, top, 32, 22, 1.5, 'charcoal');
      rod('dell_stand', [80, 12, top + 1.5], [80, 12, monitorBottom + 18], 4, 4, 'charcoal');
      block('dell_panel', 19.2, 12.5, monitorBottom, 121.6, 5, 36.6);
      block('dell_screen', 20.2, 17.5, monitorBottom + 1, 119.6, .2, 34.6, 'screen');
      area('glider', 47.5, 82.5, 65, 65);
      const chairStart = parts.length;
      round('glider_lift', [80, 115, 25], 3, 40, 'metal');
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * 2 / 5, x = 80 + Math.cos(a) * 29, y = 115 + Math.sin(a) * 29;
        rod(`glider_spoke_${i}`, [80, 115, 12], [x, y, 5], 3, 3);
        round(`glider_caster_${i}`, [x, y, 3.5], 3.5, 4, 'black', 'x');
      }
      block('glider_seat', 55, 90, 40, 50, 50, 7, 'chair', .025);
      rod('glider_spine', [80, 115, 40], [80, 138, 85], 4, 4);
      block('glider_back', 57, 134, 49, 46, 6, 49, 'chair', .025);
      for (const [i, x] of [50, 106].entries()) {
        rod(`glider_arm_support_${i}`, [x + 2, 115, 43], [x + 2, 115, 65], 2, 2);
        block(`glider_arm_${i}`, x, 101, 65, 4, 28, 3);
      }
      for (const part of parts.slice(chairStart)) part.category = 'chair';

      area('eton_mat', 227, 0, 170, 103);
      block('eton_mat', 227, 0, 0, 170, 103, .5, 'rigMat', 0);
      area('recart', 266.4, 6, 130.6, 71);
      for (const [i, y] of [12.5, 62.7].entries()) block(`recart_rail_${i}`, 266.4, y, 2.6, 130.6, 7.8, 7.8);
      for (const [i, x] of [268, 389.2].entries()) {
        for (const [j, y] of [6, 69.2].entries()) block(`recart_foot_${i}_${j}`, x, y, .5, 7.8, 7.8, 2.1);
        block(`recart_crossrail_${i}`, x, 12.5, 2.6, 7.8, 58, 7.8);
      }
      for (const [i, y] of [12.5, 62.7].entries()) block(`recart_upright_${i}`, 299.6, y, 10.4, 7.8, 7.8, 60.3);
      block('recart_upright_bridge', 299.6, 12.5, 62.9, 7.8, 58, 7.8);
      block('recart_wheel_deck', 307.4, 18, 41.3, 46.2, 47, 2);
      for (const [i, y] of [20, 63].entries()) rod(`recart_wheel_brace_${i}`, [303.5, y, 25], [345, y, 41.3], 3, 3);
      const pedalVertices = [[266.4,18,12],[299.6,18,24],[299.6,65,24],[266.4,65,12],
        [266.4,18,10.4],[299.6,18,22.4],[299.6,65,22.4],[266.4,65,10.4]].map(point);
      parts.push({name:'recart_pedal_deck',type:'mesh',vertices:pedalVertices,
        faces:[[0,1,2,3],[7,6,5,4],[0,4,5,1],[1,5,6,2],[2,6,7,3],[3,7,4,0]],material:'black',category:'furniture'});
      for (const [i, y] of [26, 41.5, 57].entries()) {
        rod(`p1000_link_${i}`, [277, y, 16], [273, y, 36], 3, 3, 'metal');
        block(`p1000_pedal_${i}`, 270, y - 4, 29, 3, 8, 12, 'metal');
      }
      block('alpha_mini', 315, 33, 43.3, 22, 17, 14.7);
      round('alpha_shaft', [339, 41.5, 55], 2, 4, 'metal', 'x');
      for (let i = 0; i < 24; i++) {
        const a = i * Math.PI / 12, b = (i + 1) * Math.PI / 12;
        rod(`gt_neo_rim_${i}`, [341,41.5 + 13.5 * Math.cos(a),55 + 13.5 * Math.sin(a)],
          [341,41.5 + 13.5 * Math.cos(b),55 + 13.5 * Math.sin(b)], 3, 3);
      }
      block('gt_neo_hub', 340, 33, 51, 2, 17, 8);
      for (const [i, y] of [27, 54].entries()) block(`recart_seat_rail_${i}`, 347, y, 10.4, 50, 2, 6.6, 'metal');
      block('recart_seat_cushion', 347, 14.5, 17, 44, 54, 13, 'black', .035);
      block('recart_seat_back', 388, 17.5, 30, 9, 48, 47, 'black', .035);
      block('recart_seat_headrest', 389, 28, 77, 8, 27, 20, 'black', .03);
      for (const [i, y] of [14.5, 63.5].entries()) block(`recart_seat_bolster_${i}`, 355, y, 28, 34, 5, 14, 'black', .02);
      block('lx_clamp_upper', 276, 3, 74, 8, 10, 1.5);
      block('lx_clamp_back', 276, 2, 66, 8, 1, 9.5);
      block('lx_clamp_lower', 276, 3, 66, 8, 8, 1.5);
      round('lx_clamp_screw', [280, 8, 69], .6, 3, 'metal');
      round('lx_clamp_pad', [280, 8, 71], 2, 1, 'black');
      round('lx_pole', [280, 8, 84], 1.7, 20);
      const rigScreen = g8Position === 'rig';
      const elbow = rigScreen ? [287, 23, 100] : [260, 10, 97];
      const mount = rigScreen ? [299, 41.5, 103] : [230, 21, 100];
      rod('lx_lower_arm', [280, 8, 91], elbow, 3.5, 4);
      rod('lx_upper_arm', elbow, mount, 3.5, 4);
      round('lx_elbow', elbow, 2.4, 5);
      if (rigScreen) {
        block('g8_panel', 300, .8, 85, 12.81, 81.36, 36.35);
        block('g8_screen', 312.81, 1.8, 86, .1, 79.36, 34.35, 'screen');
        block('g8_vesa_plate', 298, 36.5, 98, 2, 10, 10);
      } else {
        block('g8_panel', 189, 22, 82, 81.36, 12.81, 36.35);
        block('g8_screen', 190, 34.81, 83, 79.36, .1, 34.35, 'screen');
        block('g8_vesa_plate', 225, 20, 95, 10, 2, 10);
      }
      area('gaming_pc', 165, 15, 23, 46);
      for (const [i, x] of [167, 184].entries()) for (const [j, y] of [17, 57].entries())
        block(`gaming_pc_foot_${i}_${j}`, x, y, 74, 2, 2, 2);
      block('gaming_pc_case', 165, 15, 76, 22.4, 45.5, 45, 'charcoal');
      block('gaming_pc_window', 187.4, 18, 79, .6, 40, 38, 'glass');
      for (let i = 0; i < 3; i++) round(`gaming_pc_front_fan_${i}`, [176.5, 60.8, 83 + i * 13], 5.5, .4, 'black', 'y');
      block('gaming_pc_power', 183, 59, 120.5, 1, 1, .5, 'metal');

      for (let i = 0; i < 10; i++) {
        const x = 23.5 + i * 35;
        block(`eket_${i}_bottom`, x, 0, 180, 35, 35, 1.8, 'cashmere');
        block(`eket_${i}_top`, x, 0, 213.2, 35, 35, 1.8, 'cashmere');
        block(`eket_${i}_back`, x, 0, 181.8, 35, 1.8, 31.4, 'cashmere');
        for (const [j, sx] of [x, x + 33.2].entries()) block(`eket_${i}_side_${j}`, sx, 1.8, 181.8, 1.8, 33.2, 31.4, 'cashmere');
      }
      block('led_outlet_1_05_L01', 26, 0, 216, 8, 1.2, 8, 'tray');
      materials.oliveLeather = { color:'#626b46', roughness:.64 };
      materials.clementOak = { color:'#bc9b71', roughness:.65, grain:'z' };
      // Upright Medium envelope, not the 125 cm reclined depth: https://cdn.eleganthome.lt/2025/12/Flexlux-retail-Relax-chair-3.pdf#page=2
      area('clement_chair', 5, 222, 83, 83);
      area('clement_footstool', 20, 168, 53, 44);
      function starBase(name, x, y, reach, height) {
        round(`${name}_column`, [x, y, height / 2 + 5], 2.5, height + 10);
        for (let i = 0; i < 5; i++) {
          const angle = -Math.PI / 2 + i * Math.PI * 2 / 5;
          const tip = [x + Math.cos(angle) * reach, y + Math.sin(angle) * reach, 2];
          rod(`${name}_spoke_${i}`, [x, y, 10], tip, 3.5, 2);
          round(`${name}_glide_${i}`, [tip[0], tip[1], 1], 2, 2);
        }
      }
      starBase('clement_chair', 46.5, 263.5, 36, 18.4);
      starBase('clement_footstool', 46.5, 190, 20, 12.1);
      round('clement_chair_mount', [46.5, 263.5, 29], 4, 10);
      round('clement_footstool_mount', [46.5, 190, 25], 3, 10);
      block('clement_chair_seat_shell', 16, 222, 34, 61, 58, 4, 'clementOak', .018);
      block('clement_chair_seat', 21.5, 222, 38, 50, 53, 9, 'oliveLeather', .04);
      const chairBackStart = parts.length;
      block('clement_chair_back_shell', 15, 278, 38, 63, 3, 70, 'clementOak', .018);
      block('clement_chair_lumbar', 17, 269, 45, 59, 9, 20, 'oliveLeather', .035);
      block('clement_chair_back', 17, 271, 65.5, 59, 7, 24.5, 'oliveLeather', .035);
      block('clement_chair_headrest', 21, 269, 90.5, 51, 10, 17.5, 'oliveLeather', .04);
      for (const part of parts.slice(chairBackStart)) {
        const [cx, cy, cz] = part.position, [w, d, h] = part.size;
        const r = Math.min(part.bevel, w / 2, h / 2), outline = [];
        for (const [x,z,a] of [[cx+w/2-r,cz+h/2-r,0],[cx-w/2+r,cz+h/2-r,Math.PI/2],
          [cx-w/2+r,cz-h/2+r,Math.PI],[cx+w/2-r,cz-h/2+r,Math.PI*1.5]])
          for (let i=0;i<=4;i++) outline.push([x+r*Math.cos(a+i*Math.PI/8),z+r*Math.sin(a+i*Math.PI/8)]);
        const vertices = [-1,1].flatMap(side=>outline.map(([x,z])=>
          [x,cy+side*d/2+(z-.38)*24/70,z*74/70-.38*4/70]));
        const ring = outline.map((_,i)=>i), n = ring.length;
        const faces = [ring,[...ring].reverse().map(i=>i+n),...ring.map(i=>[i,i+n,(i+1)%n+n,(i+1)%n])];
        Object.assign(part,{type:'mesh',vertices,faces});
        delete part.position;delete part.size;
      }
      for (const [i, x] of [5, 74].entries()) {
        block(`clement_chair_arm_shell_${i}`, x, 232, 44, 14, 51, 13, 'clementOak', .035);
        block(`clement_chair_arm_pad_${i}`, x, 231, 55, 14, 52, 7, 'oliveLeather', .03);
      }
      block('clement_footstool_shell', 20, 168, 27, 53, 44, 4, 'clementOak', .025);
      block('clement_footstool_cushion', 20, 168, 31, 53, 44, 8, 'oliveLeather', .04);
      round('side_table_base', [114, 277, 2], 18, 4, 'metal');
      round('side_table_stem', [114, 277, 24], 2, 44, 'metal');
      round('side_table_top', [114, 277, 47], 20, 2, 'walnut');
      round('floor_lamp_base', [107, 220, 2], 13, 4, 'metal');
      round('floor_lamp_stem', [107, 220, 75], 1, 146, 'metal');
      round('floor_lamp_shade', [107, 220, 148], 14, 20, 'linen');
      for (const part of parts) {
        if (/^recart_(rail|crossrail|upright|wheel_brace)/.test(part.name)) part.material = 'rigFrame';
        if (/^recart_(wheel_deck|pedal_deck)$/.test(part.name) || part.name === 'alpha_mini') part.material = 'rigDeck';
        if (/^recart_seat_(cushion|back|headrest)$/.test(part.name)) part.material = 'rigSeat';
        if (part.name.startsWith('recart_seat_bolster_') || part.name === 'gt_neo_hub') part.material = 'rigAccent';
      }
      return { name:'1.05 office layout', parts, materials, lights, floorHeight:0, footprints, g8Position,
        desk:{x:1.25,z:13.6,top:top/100,seatedTop:.74,standingTop:1.12,eyeSeated:1.2,eyeStanding:1.68,facing:[0,-1]},
        notes:[
          'Room 400 × 310 cm, clear height 252 cm. Finished clear size about 397 × 307 cm is an estimate; placement uses the nominal walls.',
          'Liftor Expert 160 × 80 cm, seated top 74 cm, range 61–126 cm. Top thickness 2.5 cm, leg positions and Dell panel bottom 84 cm are estimates. Dell U4919DW panel 121.6 × 36.6 cm.',
          'Autonomous SmartDesk 2 Premium 135 × 74 cm, walnut top and black frame, 5 cm off the atrium wall for the monitor clamp. Minimum frame width 106.7 cm is unverified. Foot length about 66 cm, frame sections and heights are estimates.',
          'RECART GTR S Evo Black pedal end sits under the Autonomous top, east of its east leg. Estimated 6 cm columns and 2 cm foot height leave only 2 mm horizontal and 6 mm vertical clearance; this is not a measured fit approval.',
          'Simagic P1000, Alpha Mini and GT Neo positions and shapes are estimates. RECART seat shape and cushion/back heights are estimates; Eton mat thickness about 0.5 cm is an estimate.',
          'Rig colours separate the frame, decks, seat and controls for visibility; they are illustrative, not product finishes.',
          'Samsung Odyssey OLED G8 34-inch G85SD panel 81.36 × 36.35 × 12.81 cm, 5.5 kg, VESA 100. Ergotron LX 45-241-224 matte-black desk arm, 20 cm pole, up to 64 cm extension and 33 cm lift, 360-degree pan and rotation; joint and clamp shapes are estimates.',
          'G8 rig position faces east; desk position faces south. Nominal VESA-centre reach is about 43 cm for the rig and 54 cm for the desk. The rig position requires the Autonomous top at its seated height of about 74 cm; Raise work desk moves only the Liftor.',
          'Gaming PC on the Autonomous top: mid tower about 23 × 46 × 47 cm, estimate. Case model and internal components are unknown.',
          'Ten IKEA EKET 35 cm cubes, bottom 180 cm and top 215 cm assumed. LED outlet 1.05-L01 at x 30 cm, height 220 cm; lighting hardware not chosen.',
          'Flexlux Clement Medium IV chair and matching footstool: olive-green Nature leather, oak veneer shells and black five-star bases. Upright chair envelope 83 × 83 × 112 cm and seat height 47 cm follow the Flexlux dimension drawing; the Momenti listing gives different height/depth values. Footstool 53 × 44 × 39 cm follows the selected listing. Upholstery and shell contours are approximations, not a reclined-clearance model.',
          '3DE ING Glider footprint about 65 cm is an estimate. Side table and floor lamp are placeholders, not chosen.',
          'O3a opening sash is on the atrium half per the architect drawing, not confirmed by SEDMA; fixed glazing faces the guest-room corner.',
        ] };
    }
    const deskTop = standing ? 0.98 : 0.66;
    const deskX = 0.55, deskZ = 7.47, deskW = 1.6, direction = 1;
    const desk = { x: deskX + deskW / 2, z: deskZ + 0.4, seatedTop: 0.66,
      standingTop: 0.98, top: deskTop, eyeSeated: 1.06,
      eyeStanding: 1.46, facing: [0, direction] };

    function deskFrame(name, x, z, w, d, top, adjustable) {
      footprint(name, x, z, w, d);
      box(`${name}_top`, x, z, top - 0.03, w, d, 0.03, 'black', 0.009);
      if (!adjustable) {
        for (const [i, px] of [x + 0.08, x + w - 0.14].entries()) {
          for (const [j, pz] of [z + 0.08, z + d - 0.14].entries()) {
            box(`${name}_leg_${i}_${j}`, px, pz, 0, 0.06, 0.06, top - 0.03, 'oak');
          }
        }
        for (const [i, pz] of [z + 0.10, z + d - 0.12].entries()) box(`${name}_apron_${i}`, x + 0.1, pz, top - 0.11, w - 0.2, 0.02, 0.08, 'oak');
        return;
      }
      for (const [i, px] of [x + 0.18, x + w - 0.18].entries()) {
        box(`${name}_foot_${i}`, px - 0.055, z + 0.08, 0.016, 0.11, d - 0.16, 0.04, 'charcoal', 0.015);
        for (const [j, pz] of [z + 0.12, z + d - 0.12].entries()) cylinder(`${name}_glide_${i}_${j}`, [px, pz, 0.012], 0.035, 0.024, 'black');
        box(`${name}_column_${i}`, px - 0.04, z + d / 2 - 0.04, 0.056, 0.08, 0.08, adjustable ? 0.42 : top - 0.11, 'charcoal');
        if (adjustable) {
          box(`${name}_telescope_${i}`, px - 0.031, z + d / 2 - 0.031, 0.43, 0.062, 0.062, top - 0.48, 'metal');
          box(`${name}_upper_column_${i}`, px - 0.025, z + d / 2 - 0.025, top - 0.21, 0.05, 0.05, 0.16, 'charcoal');
        }
        box(`${name}_top_bracket_${i}`, px - 0.06, z + 0.09, top - 0.06, 0.12, d - 0.18, 0.03, 'charcoal');
      }
      box(`${name}_crossbeam`, x + 0.18, z + d / 2 - 0.027, top - 0.095, w - 0.36, 0.054, 0.04, 'charcoal');
    }
    deskFrame('work_desk', deskX, deskZ, deskW, 0.8, deskTop, true);
    notes.push('AlzaErgo ET1 NewGen frame with a 160 × 80 cm black laminate top. Frame details are approximate.');
    const shelfWidth = 1.80, shelfHeight = 0.30, shelfDepth = 0.22, shelfBoard = 0.018;
    const shelfBays = 4;
    const shelfX = deskX, shelfZ = 8.29 - shelfDepth, shelfBottom = 1.80;
    box('wall_cubby_bottom', shelfX, shelfZ, shelfBottom, shelfWidth, shelfDepth, shelfBoard);
    box('wall_cubby_top', shelfX, shelfZ, shelfBottom + shelfHeight - shelfBoard, shelfWidth, shelfDepth, shelfBoard);
    const cubbyClearWidth = (shelfWidth - shelfBoard * (shelfBays + 1)) / shelfBays;
    for (let i = 0; i <= shelfBays; i++) {
      box(`wall_cubby_divider_${i}`, shelfX + i * (cubbyClearWidth + shelfBoard), shelfZ,
        shelfBottom + shelfBoard, shelfBoard, shelfDepth, shelfHeight - 2 * shelfBoard);
    }
    notes.push(`${shelfBays}-compartment wall shelf: custom ${Math.round(shelfWidth * 100)}×30×22 cm, 18 mm board. Bottom at 1.80 m above the floor to clear the raised monitor.`);
    const userEdge = direction < 0 ? deskZ + 0.8 : deskZ;
    const monitorZ = direction < 0 ? deskZ + 0.16 : deskZ + 0.64;
    const keyboardZ = direction < 0 ? deskZ + 0.51 : deskZ + 0.19;
    box('monitor_base', desk.x - 0.16, monitorZ - 0.09, deskTop, 0.32, 0.18, 0.015, 'charcoal', 0.014);
    beam('monitor_stem', [desk.x, monitorZ, deskTop + 0.015], [desk.x, monitorZ, deskTop + 0.24], 0.035, 0.045);
    const monitorW = 0.65, monitorH = 0.37;
    box('monitor_frame', desk.x - monitorW / 2, monitorZ - 0.025, deskTop + 0.14, monitorW, 0.05, monitorH, 'black', 0.012);
    const screenZ = monitorZ - direction * 0.026;
    box('monitor_display', desk.x - monitorW / 2 + 0.009, screenZ - 0.001, deskTop + 0.149, monitorW - 0.018, 0.002, monitorH - 0.02, 'screen', 0.004);
    box('keyboard', desk.x - 0.24, keyboardZ - 0.075, deskTop, 0.43, 0.15, 0.018, 'charcoal', 0.008);
    for (let row = 0; row < 4; row++) for (let col = 0; col < 13; col++) box(`key_${row}_${col}`, desk.x - 0.227 + col * 0.031, keyboardZ - 0.062 + row * 0.031, deskTop + 0.018, 0.023, 0.023, 0.003, 'tray', 0.002);
    const keyboardCenterX = desk.x - 0.025, seatedRight = -direction;
    box('mouse_mat', keyboardCenterX + seatedRight * 0.39 - 0.125, keyboardZ - 0.10, deskTop, 0.25, 0.22, 0.003, 'chair');
    sphere('mouse', [keyboardCenterX + seatedRight * 0.365, keyboardZ, deskTop + 0.023], [0.065, 0.11, 0.04], 'tray');
    box('laptop_base', deskX + 0.05, deskZ + 0.28, deskTop, 0.30, 0.22, 0.014, 'metal');
    box('laptop_lid', deskX + 0.05, direction < 0 ? deskZ + 0.28 : deskZ + 0.49, deskTop + 0.014, 0.30, 0.012, 0.18, 'charcoal');
    const trayZ = direction < 0 ? deskZ + 0.12 : deskZ + 0.59;
    box('cable_tray_base', deskX + 0.4, trayZ, deskTop - 0.12, 1.0, 0.11, 0.012, 'charcoal');
    for (const [i, px] of [deskX + 0.43, deskX + 1.34].entries()) box(`cable_tray_hanger_${i}`, px, trayZ + 0.035, deskTop - 0.11, 0.02, 0.04, 0.08, 'charcoal');
    box('desk_controller', deskX + deskW - 0.32, userEdge - (direction < 0 ? 0.035 : 0), deskTop - 0.055, 0.14, 0.035, 0.025, 'charcoal');

    function chair(x, z) {
      const firstPart = parts.length;
      footprint('desk_chair', x - 0.35, z - 0.36, 0.7, 0.72);
      const seat = 0.40;
      cylinder('chair_lift', [x, z, seat / 2], 0.028, seat - 0.12, 'metal');
      for (let i = 0; i < 5; i++) {
        const a = i * Math.PI * 2 / 5, px = x + Math.cos(a) * 0.29, pz = z + Math.sin(a) * 0.29;
        beam(`chair_spoke_${i}`, [x, z, 0.15], [px, pz, 0.075], 0.027, 0.028);
        sphere(`chair_caster_${i}`, [px, pz, 0.04], [0.065, 0.065, 0.08], 'black');
      }
      box('chair_seat', x - 0.255, z - 0.25, seat - 0.07, 0.51, 0.50, 0.07, 'chair', 0.03);
      const backZ = z - direction * 0.22;
      beam('chair_back_spine', [x, z, seat - 0.08], [x, backZ, seat + 0.40], 0.035, 0.035);
      box('chair_back', x - 0.235, backZ - 0.04, seat + 0.02, 0.47, 0.08, 0.49, 'chair', 0.035);
      sphere('chair_lumbar', [x, backZ + direction * 0.045, seat + 0.18], [0.35, 0.055, 0.15], 'chair');
      for (const [i, px] of [x - 0.285, x + 0.285].entries()) {
        beam(`chair_arm_mount_${i}`, [x + (i ? 0.22 : -0.22), z, seat - 0.04], [px, z, seat + 0.17], 0.024, 0.024);
        box(`chair_arm_${i}`, px - 0.035, z - 0.15, seat + 0.16, 0.07, 0.29, 0.035, 'black', 0.014);
      }
      for (let i = firstPart; i < parts.length; i++) parts[i].category = 'chair';
    }
    if (!standing) chair(desk.x, userEdge - direction * 0.43);
    else notes.push('Desk chair omitted in standing view so the working position remains visible.');

    {
      footprint('sofa', 0.65, 4.33, 2.1, 0.85);
      for (const [i, px] of [0.77, 2.63].entries()) for (const [j, pz] of [4.43, 5.06].entries()) box(`sofa_leg_${i}_${j}`, px - 0.025, pz - 0.025, 0, 0.05, 0.05, 0.16, 'oak');
      box('sofa_base', 0.65, 4.33, 0.14, 2.1, 0.85, 0.22, 'linen', 0.045);
      box('sofa_back', 0.65, 4.33, 0.34, 2.1, 0.19, 0.49, 'linen', 0.055);
      for (let i = 0; i < 2; i++) {
        box(`sofa_seat_${i}`, 0.79 + i * 0.91, 4.52, 0.35, 0.88, 0.59, 0.11, 'cushion', 0.035);
        box(`sofa_back_cushion_${i}`, 0.80 + i * 0.90, 4.46, 0.48, 0.86, 0.14, 0.30, 'cushion', 0.045);
      }
      for (const [i, px] of [0.65, 2.62].entries()) box(`sofa_arm_${i}`, px, 4.37, 0.33, 0.13, 0.76, 0.27, 'linen', 0.045);
      sphere('cat_body', [1.31, 4.78, 0.565], [0.45, 0.31, 0.21], 'catWhite');
      sphere('cat_haunch', [1.46, 4.78, 0.565], [0.23, 0.28, 0.20], 'catWhite');
      const furPatch = (name, center, size, theta0, theta1, phi0, phi1) => {
        const vertices = [], faces = [], steps = 16;
        for (let row = 0; row <= steps; row++) for (let col = 0; col <= steps; col++) {
          const theta = theta0 + (theta1 - theta0) * row / steps;
          const phi = phi0 + (phi1 - phi0) * col / steps;
          vertices.push([center[0] + (size[0] / 2 + 0.001) * Math.sin(theta) * Math.cos(phi),
            center[1] + (size[1] / 2 + 0.001) * Math.sin(theta) * Math.sin(phi),
            center[2] + (size[2] / 2 + 0.001) * Math.cos(theta)]);
          if (row < steps && col < steps) {
            const a = row * (steps + 1) + col;
            faces.push([a, a + steps + 1, a + steps + 2, a + 1]);
          }
        }
        parts.push({ name, type: 'mesh', vertices, faces, material: 'catFur', category: 'furniture' });
      };
      furPatch('cat_back_patch', [1.31, 4.78, 0.565], [0.45, 0.31, 0.21], 0.18, 1.62, 3.25, 5.85);
      furPatch('cat_hip_patch', [1.46, 4.78, 0.565], [0.23, 0.28, 0.20], 0.65, 1.85, -0.8, 1.25);
      for (let i = 0; i < 18; i++) {
        const angle = -0.6 + i * 0.18, radius = 0.075 - i * 0.0018;
        sphere(`cat_tail_${i}`, [1.32 + Math.cos(angle) * 0.225, 4.78 + Math.sin(angle) * 0.158, 0.505],
          [radius, radius, radius], 'catFur');
      }
      sphere('cat_chest', [1.20, 4.855, 0.55], [0.20, 0.18, 0.14], 'catWhite');
      sphere('cat_paw_left', [1.16, 4.93, 0.49], [0.11, 0.075, 0.055], 'catWhite');
      sphere('cat_paw_right', [1.24, 4.94, 0.49], [0.10, 0.07, 0.05], 'catWhite');
      sphere('cat_head', [1.13, 4.855, 0.56], [0.19, 0.18, 0.16], 'catFur');
      cylinder('cat_collar', [1.205, 4.855, 0.55], 0.07, 0.012, 'catCollar', 'x');
      for (const [i, x] of [1.065, 1.19].entries()) {
        parts.push({ name: `cat_ear_${i}`, type: 'mesh', vertices: [
          [x - 0.035, 4.83, 0.605], [x + 0.035, 4.83, 0.605], [x, 4.825, 0.69], [x, 4.785, 0.605],
        ], faces: [[0, 1, 2], [1, 3, 2], [3, 0, 2], [0, 3, 1]], material: 'catFur', category: 'furniture' });
        beam(`cat_closed_eye_${i}`, [x - 0.018, 4.925, 0.575], [x + 0.018, 4.928, 0.57], 0.005, 0.005, 'catEye');
      }
      sphere('cat_muzzle', [1.13, 4.935, 0.535], [0.082, 0.035, 0.055], 'catWhite');
      sphere('cat_face_blaze', [1.155, 4.937, 0.554], [0.024, 0.018, 0.060], 'catWhite');
      sphere('cat_nose', [1.13, 4.954, 0.55], [0.018, 0.012, 0.012], 'catFur');
      footprint('east_storage', 3.55, 7.2, 0.4, 1.0);
      box('east_storage_base', 3.55, 7.2, 0, 0.4, 1.0, 0.025);
      box('east_storage_top', 3.55, 7.2, 0.775, 0.4, 1.0, 0.025);
      for (const [i, pz] of [7.2, 8.175].entries()) box(`east_storage_side_${i}`, 3.55, pz, 0, 0.4, 0.025, 0.8);
      box('east_storage_back', 3.938, 7.2, 0, 0.012, 1.0, 0.8);
      box('east_storage_shelf', 3.57, 7.225, 0.4, 0.36, 0.95, 0.02);
      for (let i = 0; i < 2; i++) {
        box(`east_storage_front_${i}`, 3.55, 7.203 + i * 0.5, 0.025, 0.016, 0.494, 0.75);
        box(`east_storage_pull_${i}`, 3.535, 7.39 + i * 0.5, 0.40, 0.025, 0.10, 0.012, 'charcoal');
      }
      for (let i = 0; i < 5; i++) box(`storage_book_${i}`, 3.62, 7.38 + i * 0.035, 0.80, 0.21, 0.027, 0.22 + i % 2 * 0.035, ['paper', 'clay', 'chair'][i % 3]);
      for (const part of parts.filter(part => part.name.startsWith('east_storage_') || part.name.startsWith('storage_book_'))) part.position[0] -= 0.015;
      const storageFootprint = footprints.find(item => item.name === 'east_storage');
      storageFootprint.x0 -= 0.015;
      storageFootprint.x1 -= 0.015;
    }
    desk.z = userEdge - direction * 0.43;
    for (const part of parts) {
      if (part.material === 'oak' && /^(wall_cubby_|south_storage_|south_display_|east_storage_)/.test(part.name)) part.material = 'cashmere';
    }
    notes.push('Visible storage boards use U702 ST9 cashmere-grey as an approximate screen colour. Desk finishes remain proposals.');
    return { name: `${id} office proposal`, parts, materials, lights, floorHeight: 0, footprints, desk, notes };
  }
  return { build };
})();
if (typeof module !== 'undefined') module.exports = { OfficeFurniture };
