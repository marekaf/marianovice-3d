import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createMarmolitMaterial, marmolitUVs } from './marmolit-material.js?v=3854011ec235';

function timberTexture(THREE, solidOak = false) {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const pixels = ctx.createImageData(canvas.width, canvas.height);
  for (let y = 0; y < canvas.height; y++) {
    for (let x = 0; x < canvas.width; x++) {
      let value;
      if (solidOak) {
        const drift = Math.sin(y / 110 + x / 43) + .4 * Math.sin(y / 62 - x / 31);
        const grain = Math.sin(.16 * x + 3 * drift) + .5 * Math.sin(.81 * x + 7 * drift);
        value = Math.round(241 + 3 * grain);
      } else {
        const wave = x + 2.2 * Math.sin(y * Math.PI / 256) + 0.7 * Math.sin(y * Math.PI / 64);
        const fine = Math.sin(wave * 1.73) * Math.sin(wave * 0.31);
        const rings = Math.sin(wave * 0.14 + 0.8 * Math.sin(wave * 0.033));
        value = Math.round(220 + fine * 8 + rings * 12);
      }
      const i = (y * canvas.width + x) * 4;
      pixels.data[i] = value;
      pixels.data[i + 1] = value;
      pixels.data[i + 2] = value;
      pixels.data[i + 3] = 255;
    }
  }
  ctx.putImageData(pixels, 0, 0);
  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = 4;
  return texture;
}

function timberUVs(geometry, grain, seed) {
  const positions = geometry.attributes.position;
  const normals = geometry.attributes.normal;
  const uv = geometry.attributes.uv;
  const axis = { x: 0, y: 2, z: 1 }[grain];
  const offset = seed * 0.61803398875 % 1;
  for (let i = 0; i < positions.count; i++) {
    const p = [positions.getX(i), positions.getY(i), positions.getZ(i)];
    const n = [Math.abs(normals.getX(i)), Math.abs(normals.getY(i)), Math.abs(normals.getZ(i))];
    const faceAxis = n.indexOf(Math.max(...n));
    const along = axis === faceAxis ? (axis + 1) % 3 : axis;
    const across = [0, 1, 2].find(a => a !== faceAxis && a !== along);
    uv.setXY(i, p[across] / 0.32 + offset, p[along] / 2.4 + offset);
  }
}

function cortenTexture(THREE) {
  const canvas=document.createElement('canvas');
  canvas.width=512;canvas.height=256;
  const ctx=canvas.getContext('2d'),pixels=ctx.createImageData(canvas.width,canvas.height);
  let seed=17419;
  for(let y=0;y<canvas.height;y++)for(let x=0;x<canvas.width;x++){
    const a=x/canvas.width*Math.PI*2;
    seed=Math.imul(seed,1664525)+1013904223|0;
    const patches=Math.sin(a*4+1.7*Math.sin(y*.039))*Math.sin(a*7+Math.cos(y*.047))*.6
      +Math.sin(a*11+y*.072+Math.sin(a*3-y*.054))*.35;
    const value=Math.max(95,Math.min(250,178+patches*55+(seed>>>24)/255*26));
    const i=(y*canvas.width+x)*4;
    pixels.data[i]=value;pixels.data[i+1]=value-9;pixels.data[i+2]=value-16;pixels.data[i+3]=255;
  }
  ctx.putImageData(pixels,0,0);
  const texture=new THREE.CanvasTexture(canvas);
  texture.wrapS=texture.wrapT=THREE.RepeatWrapping;
  texture.colorSpace=THREE.SRGBColorSpace;
  return texture;
}

// Materials, and the procedural textures behind them, are shared by every model built with the same
// THREE module: a spec that reads the same draws the same, and the renderer then resolves one shader
// program per spec instead of one per model. Nothing may mutate a material buildModel hands out.
const sharedByThree = new WeakMap();
function sharedAssets(THREE) {
  if (!sharedByThree.has(THREE)) sharedByThree.set(THREE, { materials: new Map(), wood: null, corten: null });
  return sharedByThree.get(THREE);
}

function createMaterial(THREE, shared, name, spec) {
  if (spec.finish === 'marmolit') return createMarmolitMaterial(THREE);
  let wood = null;
  if (spec.grain) {
    wood = spec.finish === 'solid-oak'
      ? (shared.solidOak ??= timberTexture(THREE, true))
      : (shared.wood ??= timberTexture(THREE));
  }
  const finishMap = spec.finish === 'corten' ? (shared.corten ??= cortenTexture(THREE)) : null;
  const material = new THREE.MeshPhysicalMaterial({
    color: spec.color,
    roughness: spec.roughness,
    metalness: spec.metalness || 0,
    transmission: spec.transmission || 0,
    thickness: spec.transmission ? (spec.thickness ?? 0.035) : 0,
    ior: name.toLowerCase().includes('water') ? 1.333 : 1.5,
    emissive: spec.emissive || '#000000',
    emissiveIntensity: spec.emissiveIntensity || 0,
    side: spec.doubleSided ? THREE.DoubleSide : THREE.FrontSide,
    ...(spec.grain ? { map: wood, bumpMap: wood, bumpScale: 0.0007 } : {}),
    ...(finishMap ? {map:finishMap,bumpMap:finishMap,bumpScale:.00035} : {}),
  });
  material.name = name;
  return material;
}

export function buildModel(THREE, model) {
  const group = new THREE.Group();
  group.name = model.name;
  const categoryNames = new Set(['structure', 'roof', 'furniture',
    ...model.parts.map(part => part.category || 'structure'),
    ...model.lights.map(light => light.category || 'structure')]);
  const categories = Object.fromEntries([...categoryNames].map(name => {
    const category = new THREE.Group();
    category.name = name;
    category.visible = model.categoryVisibility?.[name] !== false;
    group.add(category);
    return [name, category];
  }));
  const shared = sharedAssets(THREE);
  // A material's compiled program differs for instanced and plain meshes, and three re-resolves it on
  // every switch between the two, so each spec gets one material for each kind of mesh.
  const materialFor = (name, instanced) => {
    const key = `${instanced ? 'instanced' : 'mesh'}\n${name}\n${JSON.stringify(model.materials[name])}`;
    if (!shared.materials.has(key)) shared.materials.set(key, createMaterial(THREE, shared, name, model.materials[name]));
    return shared.materials.get(key);
  };
  const materials = new Map(Object.keys(model.materials).map(name => [name, materialFor(name, false)]));
  const batches = new Map();
  function polygonGeometry(part) {
    let geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.Float32BufferAttribute(part.vertices.flatMap(([x, y, z]) => [x, z, y]), 3));
    const indices = [];
    for (const face of part.faces) {
      for (let i = 1; i < face.length - 1; i++) indices.push(face[0], face[i + 1], face[i]);
    }
    geometry.setIndex(indices);
    if (!part.smooth) {
      const indexed = geometry;
      geometry = indexed.toNonIndexed();
      indexed.dispose();
    }
    geometry.computeVertexNormals();
    geometry.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(geometry.attributes.position.count * 2), 2));
    return geometry;
  }
  for (const [index, part] of model.parts.entries()) {
    if (part.type === 'repeatedMesh') {
      const material = materialFor(part.material, true);
      for (const [variant, repeated] of part.groups.entries()) {
        const geometry = polygonGeometry({ ...repeated, smooth: part.smooth });
        const mesh = new THREE.InstancedMesh(geometry, material, repeated.positions.length);
        mesh.name = `${part.name}_${variant}`;
        const transform = new THREE.Matrix4();
        repeated.positions.forEach(([x, y, z], instance) => {
          mesh.setMatrixAt(instance, transform.makeTranslation(x, z, y));
        });
        mesh.instanceMatrix.needsUpdate = true;
        mesh.receiveShadow = !material.transmission;
        mesh.castShadow = mesh.receiveShadow && part.castShadow !== false;
        categories[part.category || 'structure'].add(mesh);
      }
      continue;
    }
    let geometry;
    if (part.type === 'box') {
      const [w, d, h] = part.size;
      const radius = Math.min(part.bevel || 0, w / 4, d / 4, h / 4);
      geometry = radius > 0
        ? new RoundedBoxGeometry(w, h, d, 1, radius)
        : new THREE.BoxGeometry(w, h, d);
      if (model.materials[part.material].grain) timberUVs(geometry, model.materials[part.material].grain, index);
    } else if (part.type === 'beam') {
      const start = new THREE.Vector3(part.start[0], part.start[2], part.start[1]);
      const end = new THREE.Vector3(part.end[0], part.end[2], part.end[1]);
      const direction = end.clone().sub(start);
      const length = direction.length();
      const radius = Math.min(part.bevel || 0, part.width / 4, part.depth / 4, length / 4);
      geometry = radius > 0
        ? new RoundedBoxGeometry(part.width, length, part.depth, 1, radius)
        : new THREE.BoxGeometry(part.width, length, part.depth);
      if (model.materials[part.material].grain) timberUVs(geometry, model.materials[part.material].grain, index);
      geometry.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), direction.normalize()));
      const center = start.add(end).multiplyScalar(0.5);
      geometry.translate(center.x, center.y, center.z);
    } else if (part.type === 'cylinder') {
      geometry = new THREE.CylinderGeometry(part.radiusTop, part.radiusBottom, part.height, part.segments || 32);
      if (model.materials[part.material].grain) {
        const { uv, normal, position } = geometry.attributes;
        for (let i = 0; i < uv.count; i++) {
          if (Math.abs(normal.getY(i)) < 0.5) {
            const radius = part.radiusBottom + (part.radiusTop - part.radiusBottom) * uv.getY(i);
            uv.setXY(i, uv.getX(i) * Math.PI * 2 * radius / 0.32, uv.getY(i) * part.height / 2.4);
          } else {
            uv.setXY(i, position.getX(i) / 0.32, position.getZ(i) / 0.32);
          }
        }
      }
      if (part.axis === 'x') geometry.rotateZ(Math.PI / 2);
      if (part.axis === 'y') geometry.rotateX(Math.PI / 2);
    } else if (part.type === 'sphere') {
      geometry = new THREE.SphereGeometry(0.5, 16, 12);
      geometry.scale(part.size[0], part.size[2], part.size[1]);
    } else if (part.type === 'lathe') {
      geometry = new THREE.LatheGeometry(part.profile.map(([radius, height]) => new THREE.Vector2(radius, height)), part.segments || 64);
    } else if (part.type === 'mesh') {
      geometry = polygonGeometry(part);
      if (model.materials[part.material].grain) timberUVs(geometry, model.materials[part.material].grain, index);
    } else {
      throw new Error(`Unsupported model geometry: ${part.type}`);
    }
    const material = materials.get(part.material);
    if (model.materials[part.material].finish === 'marmolit') marmolitUVs(geometry);
    const mesh = new THREE.Mesh(geometry, material);
    mesh.name = part.name;
    if (part.position) mesh.position.set(part.position[0], part.position[2], part.position[1]);
    mesh.receiveShadow = !material.transmission;
    mesh.castShadow = mesh.receiveShadow && part.castShadow !== false;
    const category = part.category || 'structure';
    if (material.transmission) {
      categories[category].add(mesh);
    } else {
      const baked = geometry.clone();
      baked.translate(mesh.position.x, mesh.position.y, mesh.position.z);
      const key = `${category}/${part.material}/${mesh.castShadow ? 'shadow' : 'noshadow'}`;
      if (!batches.has(key)) batches.set(key, { category, material: part.material, castShadow: mesh.castShadow, geometries: [] });
      batches.get(key).geometries.push(baked);
      geometry.dispose();
    }
  }
  for (const { material, category, castShadow, geometries } of batches.values()) {
    if (geometries.some(geometry => geometry.index)) {
      let vertices = 0, indices = 0, attributeBytes = 0, expandedBytes = 0;
      for (const geometry of geometries) {
        const count = geometry.attributes.position.count;
        const drawCount = geometry.index?.count ?? count;
        const bytes = Object.values(geometry.attributes).reduce((sum, attribute) => sum + attribute.array.byteLength, 0);
        vertices += count;
        indices += drawCount;
        attributeBytes += bytes;
        expandedBytes += bytes / count * drawCount;
      }
      const indexedBytes = attributeBytes + indices * (vertices > 65535 ? 4 : 2);
      for (let i = 0; i < geometries.length; i++) {
        const geometry = geometries[i];
        if (indexedBytes < expandedBytes) {
          if (!geometry.index) geometry.setIndex(Array.from({ length: geometry.attributes.position.count }, (_, vertex) => vertex));
        } else if (geometry.index) {
          geometries[i] = geometry.toNonIndexed();
          geometry.dispose();
        }
      }
    }
    const mesh = new THREE.Mesh(mergeGeometries(geometries), materials.get(material));
    mesh.name = `${model.name}_${category}_${material}`;
    mesh.receiveShadow = true;
    mesh.castShadow = castShadow;
    categories[category].add(mesh);
    geometries.forEach(geometry => geometry.dispose());
  }
  const lights = model.lights.map(spec => {
    const light = new THREE.PointLight(spec.color, 0, 5, 2);
    light.name = spec.name;
    light.position.set(spec.position[0], spec.position[2], spec.position[1]);
    light.userData.night = Math.min(10, spec.power / 12);
    categories[spec.category || 'structure'].add(light);
    return light;
  });
  group.position.y = model.floorHeight;
  group.userData.lights = lights;
  group.userData.categories = categories;
  return group;
}
