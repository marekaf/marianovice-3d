"""Sample the shared site grading recipe in east/south plan coordinates."""
import math
if __package__:
    from .survey_surface import height as survey_height
else:
    from survey_surface import height as survey_height


def drainage_level(strip, x, z):
    dx = max(0, min(strip.get('xEnd', strip['x1']), x)-strip.get('xStart', strip['x0']))
    dz = max(0, min(strip.get('zEnd', strip['z1']), z)-strip.get('zStart', strip['z0']))
    return strip['level']+strip.get('fallX', 0)*dx+strip.get('fallZ', 0)*dz

def smoothstep(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3.0 - 2.0 * t)


def south_gravel_depth(spec, x, z):
    p = spec.get('southGravel')
    if not p:
        return .07
    t = max(0, min(1, (x-p['x0'])/(p['x1']-p['x0'])))
    service = 1-smoothstep(rect_distance(p['service'], x, z)/p['serviceBlend']) if p.get('service') else 0
    return p['startDepth']+(p['endDepth']-p['startDepth'])*t*(1-service)


def bank_envelope(value, level, slope, distance):
    radius = .08*min(1,distance/2)
    if not radius:
        return level
    upper, lower = level+slope*distance, level-slope*distance
    def soft_max(a,b):
        return max(a,b)+max(0,radius-abs(a-b))**2/(4*radius)
    return soft_max(lower,-soft_max(-upper,-value))


def rect_distance(rect, x, y):
    return math.hypot(max(rect["x0"] - x, 0, x - rect["x1"]),
                      max(rect["z0"] - y, 0, y - rect["z1"]))


def polygon_distance(points, x, y):
    inside, distance = False, math.inf
    for i, b in enumerate(points):
        a = points[i - 1]
        dx, dy = b[0] - a[0], b[1] - a[1]
        if (a[1] > y) != (b[1] > y) and x < dx * (y - a[1]) / dy + a[0]:
            inside = not inside
        t = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)))
        distance = min(distance, math.hypot(x - a[0] - t * dx, y - a[1] - t * dy))
    return 0 if inside else distance


def route_sample(route, x, y, bank=False):
    samples = []
    for i in range(1, len(route['points'])):
        a, b = route['points'][i - 1], route['points'][i]
        dx, dy = b[0] - a[0], b[1] - a[1]
        t = max(0, min(1, ((x - a[0]) * dx + (y - a[1]) * dy) / (dx * dx + dy * dy)))
        d = math.hypot(x - a[0] - t * dx, y - a[1] - t * dy)
        samples.append((d, route['levels'][i - 1] + (route['levels'][i] - route['levels'][i - 1]) * t))
    distance = min(sample[0] for sample in samples)
    weighted, total, bank_weighted, bank_total = 0, 0, 0, 0
    for d, value in samples:
        weight = smoothstep(1 - (d - distance) / (2 if route.get('approachBank') else .2))/(d*d+1e-12)
        weighted += value * weight
        total += weight
        if bank and route.get('approachBank'):
            bank_weight = 1/(d*d+1e-12)
            bank_weighted += value * bank_weight
            bank_total += bank_weight
    level = weighted / total
    if bank_total:
        level += (bank_weighted/bank_total-level)*smoothstep((distance-route['width']/2)/.3)
    if route.get('levelAxis'):
        p = route['levelAxis']
        length = abs(p['end']-p['start'])
        u = max(0, min(length, ((x if p['axis'] == 'x' else y)-p['start'])*(1 if p['end']>p['start'] else -1)))
        easing = min(p.get('easing', 0), length/2)
        def area(v):
            return v/2-easing*math.sin(math.pi*v/easing)/(2*math.pi)
        t = ((area(u) if u<easing else length-easing-area(length-u) if u>length-easing else u-easing/2)/(length-easing)) if easing else u/length
        level = route['levels'][0]+(route['levels'][-1]-route['levels'][0])*t
        if p.get('steps'):
            level=route['levels'][0]+(route['levels'][-1]-route['levels'][0])*math.floor(u/length*p['steps']+1e-9)/p['steps']
    if route.get('startRect'):
        d = rect_distance(route['startRect'], x, y)
        level = route['levels'][0]+(level-route['levels'][0])*smoothstep(d/route.get('startBlend', .6))
    if route.get('endCircle'):
        circle = route['endCircle']
        d = max(0, math.hypot(x-circle['cx'], y-circle['cz'])-circle['radius'])
        level = route['levels'][-1]+(level-route['levels'][-1])*smoothstep(d/route.get('endBlend', .6))
    if route.get('finishJoin'):
        shared_distance, shared_level = route_sample(route['finishJoin'], x, y)
        d = max(0, shared_distance-route['finishJoin']['width']/2)
        level += (shared_level-level)*(1-smoothstep(d/.5))
    return distance, level


def route_bedding(route, x, y):
    if 'startBedding' not in route:
        return route.get('bedding', .04)
    a, b = route['points'][:2]
    dx, dy = b[0]-a[0], b[1]-a[1]
    distance = ((x-a[0])*dx+(y-a[1])*dy)/math.hypot(dx, dy)
    return route['startBedding']+(route['bedding']-route['startBedding'])*smoothstep(distance/1.2)


def route_bank_clearance(route, x, y):
    return min((max(0, route_sample(other, x, y)[0]-other['width']/2) for other in route.get('bankAvoidRoutes', [])), default=math.inf)


def natural_height(spec, x, z):
    p = spec['plane']
    return survey_height(spec['surveySurface'], x, z) if spec.get('surveySurface') else max(0, p['a']*x+p['b']*z+p['c'])


def driveway_finish(spec, x, z):
    c = spec.get('carportSurface')
    if c and rect_distance(c, x, z) == 0:
        return c['finishNorth']+(c['finishSouth']-c['finishNorth'])*max(0,min(1,(z-c['z0'])/(c['z1']-c['z0'])))
    p = spec['drivewayProfile']
    t = max(0,min(1,(x-p['startX'])/(p['gate'][0]-p['startX'])))
    apron = p['apronNorth']+(p['apronSouth']-p['apronNorth'])*max(0,min(1,(z-p['apronZ0'])/(p['apronZ1']-p['apronZ0'])))
    return apron+(p['gateLevel']+p['surfaceOffset']-apron)*t


def route_footprint_distance(route,x,z,distance):
    return min(max(0,distance-route['width']/2-.002),min((rect_distance(p,x,z) for p in route.get('pavingRects',[])),default=math.inf))


def route_surface_bedding(spec,x,z):
    bedding=.02
    for r in spec['routeProfiles']:
        distance,level=route_sample(r,x,z)
        d=route_footprint_distance(r,x,z,distance)
        blend=r.get('bankBlend',.5)
        if d<blend:
            bedding=max(bedding,.02+(route_bedding(r,x,z)-.02)*(1-smoothstep(d/blend)))
    for p in spec['finishPads']+[p for p in spec['protectedPads'] if 'finish' in p]:
        d=rect_distance(p,x,z)
        if d<.3:
            bedding=(p['finish']-p['level'])+(bedding-p['finish']+p['level'])*smoothstep(d/.3)
    return bedding


def grade_envelope(value,level,slope,distance):
    return max(level-slope*distance,min(level+slope*distance,value))


def outside_east_deck(spec,p,x,z):
    return p.get('id')=='eastTerrace' and spec.get('eastTerraceApron') and x>=p['x1'] and p['z0']<=z<=p['z1']

def retained_soil_height(spec,h,x,z):
    p=spec.get('eastTerraceRetainedSoil')
    if not p or x<p['x0'] or (z>p['z1'] and x<=p['x1']):
        return h
    north=max(0,p['z0']-z)
    if north>=p['northBlend']:
        return h
    east=max(0,x-p['x1'])
    south=max(0,z-p['z0']) if east>0 else 0
    level=p['level']-p['eastBankSlope']*east-p['southBankSlope']*south
    return h+(max(h,level)-h)*(1-smoothstep(north/p['northBlend']))


def drawing_height(spec, x, z, skip_bank=False):
    h = natural_height(spec, x, z)
    def apply(p, level, blend=None):
        nonlocal h
        if blend is None:
            blend = p.get('blend', 1)
        d = rect_distance(p,x,z)
        if p.get('gradingMode')=='blend':
            if d<p['blend']:
                h=level+(h-level)*smoothstep(d/p['blend'])
        elif p.get('gradingMode')=='cut':
            h=min(h,grade_envelope(h,level,p.get('bankSlope',.4),d))
        else:
            h = grade_envelope(h,level,p.get('bankSlope',.4),d)
    for p in spec['drawingGrades']:
        dx=max(0,min(p['x1']-p['x0'],x-p['x0']))
        level=p['level']+p.get('fallX',0)*dx
        if 'southLevel' in p:
            level+=(p['southLevel']+p.get('southFallX',0)*dx-level)*max(0,min(1,(z-p['z0'])/(p['z1']-p['z0'])))
        apply(p,level)
    if spec.get('drivewayProfile'):
        p=spec['drivewayProfile']
        d=polygon_distance(p['points'],x,z)
        h=grade_envelope(h,driveway_finish(spec,x,z)-p['surfaceOffset'],.4,d)
    for p in spec.get('gatheringPads',[]):
        d=rect_distance(p,x,z) if 'radius' not in p else max(0,math.hypot(x-p['cx'],z-p['cz'])-p['radius'])
        level = p['level'] + p.get('fallX',0)*(x-p.get('cx',x))
        h=grade_envelope(h,level,.4,d)
    for p in spec.get('protectedPads',[]):
        apply(p,p['level']+p.get('fallX',0)*max(0,min(p['x1']-p['x0'],x-p['x0'])),p.get('blend',1))
    for p in spec['finishPads']:
        if not outside_east_deck(spec,p,x,z):
            apply(p,p['level'],p['blend'])
    for strip in spec['drainageStrips'][1:]+spec['drainageStrips'][:1]:
        d=rect_distance(strip,x,z)
        slope=.4+.8*(1-smoothstep(max(0,z-spec['westBank'].get('endZ',spec['westPlatform']['z1']))/2))*(1-smoothstep((x-strip['x0'])/.5))
        h=grade_envelope(h,drainage_level(strip,x,z),slope,d)
    bedding=route_surface_bedding(spec,x,z)
    for r in spec['routeProfiles']:
        distance,level=route_sample(r,x,z)
        d=route_footprint_distance(r,x,z,distance)
        h=grade_envelope(h,level-bedding,r.get('bankSlope',.4),d)
    for p in spec['finishPads']:
        d=rect_distance(p,x,z)
        if d<.25 and not outside_east_deck(spec,p,x,z):
            h=min(h,p['level']+(h-p['level'])*smoothstep(d/.25))
    for p in spec.get('gatheringPads',[]):
        if 'radius' not in p:
            apply(p,p['level'],.3)
    for strip in spec['drainageStrips']:
        d=rect_distance(strip,x,z)
        if d<.2:
            clear=min([rect_distance(p,x,z) for p in spec['finishPads']]+[max(0,route_sample(route,x,z)[0]-route['width']/2) for route in spec['routeProfiles']])
            h+=(drainage_level(strip,x,z)-h)*(1-smoothstep(d/.2))*smoothstep(clear/.5)
    for p in sorted([p for p in spec['protectedPads'] if p.get('id') in ['north-facade','south-facade','heat-pump-service']],key=lambda p:p.get('id')=='heat-pump-service'):
        d=rect_distance(p,x,z)
        if d<p['blend']:
            level=p['level']+p.get('fallX',0)*max(0,min(p['x1']-p['x0'],x-p['x0']))
            h+=(grade_envelope(h,level,p.get('bankSlope',.4),d)-h)*(1-smoothstep(d/p['blend']))
    pond=spec.get('pond')
    if pond:
        r=math.hypot((x-pond['cx'])/pond['rx'],(z-pond['cz'])/pond['rz'])
        if r<1:
            h=min(h,pond['edge']-pond['depth']*.5*(1+math.cos(r*math.pi)))
        elif r<1.5:
            h=min(h,pond['edge']+(h-pond['edge'])*smoothstep((r-1)/.5))
    if spec.get('benchPad'):
        p=spec['benchPad']
        d=math.hypot(max(p['x0']-x,0,x-p['x1'])/p['blend'],max(p['z0']-z,0)/p['blend'],max(z-p['z1'],0)/p['southBlend'])
        if p.get('bankSlope'):
            h=grade_envelope(h,p['level'],p['bankSlope'],rect_distance(p,x,z))
        elif d<1:
            h=p['level']+(h-p['level'])*smoothstep(d)
    if spec.get('houseExcavation'):
        p=spec['houseExcavation']
        d=polygon_distance(p['points'],x,z)
        if d<p['blend']:
            h=min(h,p['level']+(h-p['level'])*smoothstep(d/p['blend']))
    if spec.get('drivewayProfile'):
        p=spec['drivewayProfile']
        d=polygon_distance(p['points'],x,z)
        level=driveway_finish(spec,x,z)-p['surfaceOffset']
        h=min(h,grade_envelope(h,level,.4,d))
    c=spec.get('carportSurface')
    if c:
        apply(c,c['finishNorth']+(c['finishSouth']-c['finishNorth'])*max(0,min(1,(z-c['z0'])/(c['z1']-c['z0'])))-.04,.3)
    h=retained_soil_height(spec,h,x,z)
    for p in [spec.get('gateRunback'),spec.get('wicketLanding')]:
        if p:
            d=polygon_distance(p['points'],x,z)
            if d<p['blend']:
                h=p['level']+(h-p['level'])*smoothstep(d/p['blend'])
    if skip_bank:
        return h
    west=spec['westPlatform']
    end_blend=1-smoothstep(max(west['z0']-z,0,z-spec['westBank'].get('endZ',west['z1']))/1.5)
    bank=spec['westBank']
    if west['x1']<=x<west['x1']+bank['width']:
        foot=drawing_height(spec,west['x1']+bank['width'],z,True)
        crest=drawing_height(spec,west['x1'],z,True)
        target=crest+(foot-crest)*(x-west['x1'])/bank['width']
        h+=(target-h)*end_blend
    approach = spec.get('saunaApproach')
    if approach:
        distance = rect_distance(approach, x, z)
        if distance < approach['blend']:
            level = max(approach['outletLevel'], approach['level'] + max(0, x-approach['x0'])*approach['fallX'] + (z-approach['z0'])*approach['fallZ'])
            h += (level-h)*(1-smoothstep(distance/approach['blend']))
    band = spec.get('northBand')
    if band and .4 < z < band['z1'] + .6 and band['x0'] - 3 < x < band['x1'] + 1:
        outlet_x = max(band['x0'], min(band.get('outletEastX',band['x0']), band.get('outletDiagonal',band['x0']+z)-z))
        fall_to_outlet = band['outletDepth'] * (1 - smoothstep((x-outlet_x)/(band['facadeX']-outlet_x)))
        level = band['level'] + band['fallNorth']*(min(z,band['z1'])-band['z1']) - fall_to_outlet
        side = max(outlet_x-x, 0, x-band['x1'])
        shoulder = .26 - .17*smoothstep((z-6.1)/.95)
        distance = math.hypot(side, max(0,z-band['z1']))
        target = min(h,level+shoulder*side) if z < band['z0'] else grade_envelope(h,level,shoulder,distance)
        blend = (smoothstep((z-.4)/.6) * (1-smoothstep(max(0,z-band['z1'])/.6))
                 * (1-smoothstep(max(0,x-band['x1']))) * (1-smoothstep(max(0,outlet_x-x-1)/2)))
        h += (target-h)*blend
    east = spec.get('eastBand')
    if east:
        distance = rect_distance(east, x, z)
        if distance < .6:
            east_level = east['level'] - east['fallEast'] * max(0, x-east['x0'])
            north_level = east['level'] + band['fallNorth'] * min(0, z-east['z0'])
            target = min(east_level, north_level)
            h += (target-h)*(1-smoothstep(distance/.6))
    flank=spec.get('diningBank')
    if flank and flank['x0'] <= x < flank['x1']+1.1:
        along=min(1,(x-flank['x0'])/(flank['x1']-flank['x0']))
        distance=math.hypot(max(flank['z0']-z,0,z-flank['z1']),max(0,x-flank['x1']))
        grade=flank['top']+(flank['bottom']-flank['top'])*along-.04
        soil=spec.get('eastTerraceRetainedSoil')
        clearance=smoothstep((soil['z0']-.04-z)/(soil['z0']-.04-flank['z1'])) if soil and z>flank['z1'] else 1
        h+=min(0,grade-h)*(1-smoothstep(distance/1.1))*clearance
    for landing in (spec.get('diningLanding'),spec.get('atriumLanding')):
        if not landing:
            continue
        distance = rect_distance(landing,x,z)
        if distance < .25:
            h += (landing['level']-h)*(1-smoothstep(distance/.25))
    paving = spec.get('diningPaving')
    if paving:
        inside = min(x-paving['x0'],paving['x1']-x,z-paving['z0'],paving['z1']-z)
        if inside>0:
            h += (paving['level']-h)*smoothstep(inside/.06)
    for bank in spec.get('atriumBanks', []):
        along = max(bank['z0']-z, 0, z-bank['z1'])
        across = max(bank['x0']-.65-x,0,x-bank['x0'])
        width = 1.4 if x < bank['x0'] else bank['x1']-bank['x0']
        if along < .60 and across < width:
            court = spec.get('productiveCourt')
            court_weight = smoothstep(rect_distance(court,x,z)/.3) if court else 1
            weight = court_weight*(1-smoothstep(along/.60))*(1-smoothstep(across/width))
            h += max(0,bank['level']-h)*weight
    for p in spec.get('stepCuts',[]):
        h=min(h,p['level']+p['bankSlope']*rect_distance(p,x,z))
    fence_weight,fence_level,fence_distance=0,0,1
    west_fence_banks=[]
    for segment in spec.get('fixedFences',{}).get('segments',[]):
        a,b=segment['start'],segment['end']
        dx,dz=b[0]-a[0],b[1]-a[1]
        t=max(0,min(1,((x-a[0])*dx+(z-a[1])*dz)/(dx*dx+dz*dz)))
        bx,bz=a[0]+dx*t,a[1]+dz*t
        d=math.hypot(x-bx,z-bz)
        if d<1e-9:
            return natural_height(spec,x,z)
        if segment.get('earthBank') or (a[0]<west['x0'] and b[0]<west['x0']):
            west_fence_banks.append((natural_height(spec,bx,bz),d))
            continue
        width=max(.1,min(spec['boundaryBankWidth'],min(rect_distance(p,bx,bz) for p in spec.get('boundaryGradePads',[spec['westPlatform']]))))
        if d<width:
            w=(1-d/width)/(d*d)
            fence_level+=natural_height(spec,bx,bz)*w
            fence_weight+=w
            fence_distance=min(fence_distance,d/width)
    if fence_weight:
        h=fence_level/fence_weight+(h-fence_level/fence_weight)*fence_distance
    for level,d in west_fence_banks:
        h=grade_envelope(h,level,.5,d)
    return h


def route_height(spec,x,z):
    ground=height(spec,x,z)
    apron=spec.get('eastTerraceApron')
    bedding=route_surface_bedding(spec,x,z)
    if apron and rect_distance(apron,x,z)==0:
        bedding=min(bedding,.02+max(0,apron['level']-ground))
    p=spec.get('eastTerraceRetainedSoil')
    if p and p['x0']<=x<=p['x1'] and p['z0']-p['northBlend']<=z<=p['z1']:
        bedding=min(bedding,.02+max(0,p['level']-ground))
    h=ground+bedding
    for r in spec['routeProfiles']:
        distance,level=route_sample(r,x,z)
        d=route_footprint_distance(r,x,z,distance)
        h=max(h,level-r.get('bankSlope',.4)*d)
    pads=spec['finishPads']+[p for p in spec['protectedPads'] if 'finish' in p]+[{**p,'finish':p['level']+.1} for p in spec['gatheringPads'] if 'radius' not in p]
    for p in pads:
        d=rect_distance(p,x,z)
        if d<.6:
            h=max(h,p['finish']+(h-p['finish'])*smoothstep(d/.6))
    for p in spec.get('crossingPads',[]):
        d=rect_distance(p,x,z)
        if d<p['blend']:
            h=max(height(spec,x,z)+.02,p['finish']+(h-p['finish'])*smoothstep(d/p['blend']))
    return h


def height(spec, x, y):
    if spec.get('drawingGrades'):
        return drawing_height(spec,x,y)
    plane = spec["plane"]
    base = survey_height(spec['surveySurface'], x, y) if spec.get('surveySurface') else max(0.0, plane["a"] * x + plane["b"] * y + plane["c"])
    continuous = spec.get('continuousGrading', False)
    h = base
    for pad in spec.get('regionalGrades', []):
        distance = rect_distance(pad, x, y)
        level = pad['level'] + pad.get('fallX', 0) * min(pad['x1']-pad['x0'], max(0, x-pad['x0']))
        h = max(level-.4*distance, min(level+.4*distance, h))
    if spec.get('drivewayApron'):
        profile = spec['drivewayProfile']
        distance = rect_distance(spec['drivewayApron'], x, y)
        level = profile['startLevel']+(profile['gateLevel']-profile['startLevel'])*smoothstep((x-profile['startX'])/(profile['gate'][0]-profile['startX']))
        h = max(h, level-spec['drivewayApron']['bankSlope']*distance)
    if spec.get('regionalGrades'):
        boundary = spec['boundary']
        for i, a in enumerate(boundary):
            b = boundary[(i+1) % len(boundary)]
            dx, dy = b[0]-a[0], b[1]-a[1]
            t = max(0, min(1, ((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)))
            bx, by = a[0]+t*dx, a[1]+t*dy
            distance = math.hypot(x-bx, y-by)
            level = survey_height(spec['surveySurface'], bx, by) if spec.get('surveySurface') else max(0, plane['a']*bx+plane['b']*by+plane['c'])
            h = max(level-.4*distance, min(level+.4*distance, h))
    for rect in spec["cutRects"]:
        blend = rect.get("blend", spec["cutBlend"])
        distance = rect_distance(rect, x, y)
        if distance < blend:
            h = min(h, rect["level"] + ((h if continuous else base) - rect["level"]) * smoothstep(distance / blend))
    for pad in spec["fillPads"]:
        if continuous:
            distance = rect_distance(pad, x, y)
            blend = pad.get('blend', pad.get('eastBlend'))
            if distance < blend:
                h = max(h, pad['level'] + (h - pad['level']) * smoothstep(distance / blend))
            continue
        if pad["x0"] <= x <= pad["x1"] and pad["z0"] <= y <= pad["z1"]:
            h = max(h, pad["level"])
        elif pad["x1"] < x < pad["x1"] + pad["eastBlend"] and pad["z0"] <= y <= pad["z1"]:
            h = max(h, pad["level"] + (base - pad["level"]) * smoothstep((x - pad["x1"]) / pad["eastBlend"]))
    for pad in spec["levelPads"]:
        blend = pad.get("blend", 2.0)
        distance = rect_distance(pad, x, y)
        if distance < blend:
            h = pad["level"] + ((h if continuous else base) - pad["level"]) * smoothstep(distance / blend)
    for rect in spec["postCuts"]:
        distance = rect_distance(rect, x, y)
        if distance < rect["blend"]:
            h = min(h, rect["level"] + (h - rect["level"]) * smoothstep(distance / rect["blend"]))
    pond = spec.get('pond') or dict(cx=0,cz=0,rx=1,rz=1,edge=math.inf,depth=0,absent=True)
    radius = math.inf if pond.get('absent') else math.sqrt(((x - pond["cx"]) / pond["rx"]) ** 2 + ((y - pond["cz"]) / pond["rz"]) ** 2)
    if not continuous and radius <= 1:
        h = min(h, pond["edge"] - pond["depth"] * 0.5 * (1 + math.cos(radius * math.pi)))
    elif not continuous and radius < 1.3:
        h = min(h, pond["edge"] + ((h if continuous else base) - pond["edge"]) * smoothstep((radius - 1) / 0.3))
    if spec.get('houseExcavation'):
        excavation = spec['houseExcavation']
        distance = polygon_distance(excavation['points'], x, y)
        if distance < excavation['blend']:
            h = min(h, excavation['level'] + (h - excavation['level']) * smoothstep(distance / excavation['blend']))
    if spec.get('drivewayProfile'):
        profile = spec['drivewayProfile']
        distance = max(0, polygon_distance(profile['points'], x, y) - profile['edgeMargin'])
        if distance < profile['blend'] or spec.get('regionalGrades'):
            level = profile['startLevel'] + (profile['gateLevel'] - profile['startLevel']) * smoothstep((x - profile['startX']) / (profile['gate'][0] - profile['startX']))
            h = max(level-.4*distance,min(level+.4*distance,h)) if spec.get('regionalGrades') else level + (h - level) * smoothstep(distance / profile['blend'])
    if spec.get('finishPads'):
        distance = min(rect_distance(pad, x, y) / pad['blend'] for pad in spec['finishPads'])
        level = spec['finishedSoil'] - (.18*smoothstep((y-5.7)/1.48)*(1-smoothstep((x-14.93)/3)) if spec.get('regionalGrades') else 0)
        if spec.get('regionalGrades'):
            metres = min(rect_distance(pad, x, y) for pad in spec['finishPads'])
            h = max(level-.4*metres,min(level+.4*metres,h))
        elif distance < 1:
            h = level + (h - level) * smoothstep(distance)
    for pad in spec.get('protectedPads', []):
        distance = rect_distance(pad, x, y)
        level = pad['level']+pad.get('fallX',0)*min(pad['x1']-pad['x0'],max(0,x-pad['x0']))
        if pad.get('bankSlope'):
            h = bank_envelope(h,level,pad['bankSlope'],distance)
        elif distance < pad['blend']:
            h = level + (h - level) * smoothstep(distance / pad['blend'])
    gathering_samples = [(pad, rect_distance(pad, x, y) if 'radius' not in pad else max(0, math.hypot(x-pad['cx'], y-pad['cz'])-pad['radius'])) for pad in spec.get('gatheringPads', [])]
    core = next((pad for pad, distance in gathering_samples if distance == 0), None)
    if spec.get('regionalGrades'):
        for pad, distance in gathering_samples:
            h = max(pad['level']-.4*distance,min(pad['level']+.4*distance,h))
    elif core is not None:
        h = core['level']
    else:
        total, level, strength = 0, 0, 0
        for pad, distance in gathering_samples:
            if distance < pad['blend']:
                influence = 1-smoothstep(distance/pad['blend'])
                weight = influence/(distance*distance)
                total += weight
                level += pad['level']*weight
                strength = max(strength, influence)
        if total:
            h += (level/total-h)*strength
    for route in [r for r in spec.get('routeProfiles', []) if r.get('bankApron') and not spec.get('regionalGrades')]:
        if route.get('bankBounds') and rect_distance(route['bankBounds'], x, y) > 0:
            continue
        nearest, level = route_sample(route, x, y, True)
        clear = min([rect_distance(p, x, y) for p in spec.get('finishPads', [])+spec.get('protectedPads', [])]+[d for _, d in gathering_samples]+[polygon_distance(spec['houseExcavation']['points'], x, y) if spec.get('houseExcavation') else math.inf])
        influence = (1-smoothstep(max(0, nearest-route['width']/2)/route['bankApron']['blend']))*smoothstep(clear/route['bankApron']['clearBlend'])*smoothstep(route_bank_clearance(route, x, y))
        h += (level-route.get('bedding', .04)-h)*influence
    for route in spec.get('routeProfiles', []):
        if route.get('bankBounds') and rect_distance(route['bankBounds'], x, y) > 0:
            continue
        distance, level = route_sample(route, x, y, True)
        distance = max(0, distance - route['width'] / 2)
        blend = route.get('bankBlend', .5)
        bedding = route_bedding(route, x, y)
        if spec.get('regionalGrades'):
            target = max(level-bedding-route.get('bankSlope', .4)*distance,min(level-bedding+route.get('bankSlope', .4)*distance,h))
            for pad in spec.get('fixedFences', {}).get('levelPads', []):
                target = max(target, pad['level']-.4*rect_distance(pad, x, y))
            for strip in spec.get('drainageStrips', []):
                target = min(target, drainage_level(strip, x, y)+strip.get('bankSlope', .45)*rect_distance(strip, x, y))
            clear = min((rect_distance(p, x, y) for p in spec.get('finishPads', [])), default=math.inf) if route.get('approachBank') else math.inf
            h += (target-h)*smoothstep(clear/.3)
        elif distance < blend:
            bedding = route_bedding(route, x, y)
            clear = min([rect_distance(p, x, y) for p in spec.get('finishPads', [])+spec.get('protectedPads', [])]+[d for _, d in gathering_samples]) if route.get('approachBank') else math.inf
            influence = (1-smoothstep(distance/blend))*(smoothstep(clear/1.2) if route.get('approachBank') else 1)*smoothstep(route_bank_clearance(route, x, y))
            h += (level-bedding-h)*influence
            if route.get('approachBank'):
                h = min(h, h+(level-bedding-h)*(1-smoothstep(distance/.3))*smoothstep(route_bank_clearance(route, x, y)/.6))
    for strip in spec.get('drainageStrips', []):
        h = min(h, drainage_level(strip, x, y)+strip.get('bankSlope', .45)*rect_distance(strip, x, y))
    outer = pond.get('bankOuter', 1.3)
    if spec.get('regionalGrades') and not pond.get('absent'):
        h = max(h, pond['edge']-.4*max(0, math.hypot(x-pond['cx'], y-pond['cz'])-max(pond['rx'], pond['rz'])))
    pond_outer = outer+(pond.get('northBankOuter', outer)-outer)*max(0, (pond['cz']-y)/(pond['rz']*radius or 1))**16 if continuous and y < pond['cz'] else outer
    if continuous and radius <= 1:
        h = min(h, pond['edge'] - pond['depth'] * .5 * (1 + math.cos(radius * math.pi)))
    elif spec.get('regionalGrades') and radius > 1 and not pond.get('absent'):
        h = min(h, pond['edge']+.4*(radius-1)*min(pond['rx'],pond['rz']))
    elif continuous and radius < pond_outer:
        h = min(h, pond['edge'] + (h - pond['edge']) * smoothstep((radius - 1) / (pond_outer-1)))
    if spec.get('gateRunback'):
        runback = spec['gateRunback']
        distance = polygon_distance(runback['points'], x, y)
        if distance < runback['blend']:
            h = runback['level']+(h-runback['level'])*smoothstep(distance/runback['blend'])
    if spec.get('wicketLanding'):
        landing = spec['wicketLanding']
        distance = math.hypot(polygon_distance(landing['points'], x, y), polygon_distance(landing['boundary'], x, y))
        if distance < landing['blend']:
            h = landing['level']+(h-landing['level'])*smoothstep(distance/landing['blend'])
    if spec.get('benchPad'):
        pad = spec['benchPad']
        distance = math.hypot(max(pad['x0']-x, 0, x-pad['x1'])/pad['blend'], max(pad['z0']-y, 0)/pad['blend'], max(y-pad['z1'], 0)/pad['southBlend'])
        if pad.get('bankSlope'):
            h = grade_envelope(h,pad['level'],pad['bankSlope'],rect_distance(pad,x,y))
        elif distance < 1:
            h = pad['level']+(h-pad['level'])*smoothstep(distance)
    if spec.get('productiveCourt') and spec['productiveCourt'].get('mode') != 'level':
        court = spec['productiveCourt']
        distance = rect_distance(court, x, y)
        for route in court['routes']:
            distance = min(distance, max(0, route_sample(route, x, y)[0]-route['width']/2))
        weight = (1-smoothstep(distance/court['blend']))*(1-smoothstep((x-court['x1'])/court['eastBlend']))
        if weight:
            run = court['x1']-court['runStart']
            flat = sum(b-a for a, b in court['aisles'])
            progress = max(0, min(run, x-court['runStart']))-sum(max(0, min(b-a, x-a)) for a, b in court['aisles'])
            finish = court['greenhouseFinish']+(court['houseFinish']-court['greenhouseFinish'])*progress/(run-flat)
            greenhouse_weight = 1-smoothstep(rect_distance(court['greenhouse'], x, y)/.3)
            bedding = .06-.02*greenhouse_weight+.06*smoothstep((x-(court['x1']-.68))/.68)
            h += (finish-bedding-h)*weight
    if any(strip.get('fallX') or strip.get('fallZ') for strip in spec.get('drainageStrips', [])):
        p = next((p for p in spec.get('protectedPads', []) if p.get('id') == 'north-facade'), None)
        if p:
            h = max(h, p['level']+p.get('fallX', 0)*min(p['x1']-p['x0'], max(0, x-p['x0']))-.4*rect_distance(p, x, y))
    for strip in spec.get('drainageStrips', []):
        if strip.get('minimumSurface'):
            h = max(h, drainage_level(strip, x, y)-strip.get('bankSlope', .45)*rect_distance(strip, x, y))
    for segment in spec.get('fixedFences', {}).get('segments', []):
        a, b = segment['start'], segment['end']
        dx, dy = b[0]-a[0], b[1]-a[1]
        t = max(0, min(1, ((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy)))
        bx, by = a[0]+t*dx, a[1]+t*dy
        distance = math.hypot(x-bx, y-by)
        level = survey_height(spec['surveySurface'], bx, by) if spec.get('surveySurface') else max(0, plane['a']*bx+plane['b']*by+plane['c'])
        slope = spec['fixedFences']['bankSlope']
        for pad in spec['fixedFences'].get('levelPads', []):
            slope = max(slope, min(pad['bankSlope'], abs(pad['level']-level)/max(.001, rect_distance(pad, bx, by))))
        h = max(level-slope*distance, min(level+slope*distance, h))
    return h
