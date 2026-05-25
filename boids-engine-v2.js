class Vector {
    constructor(x = 0, y = 0) {
        this.x = x;
        this.y = y;
    }

    add(v) { this.x += v.x; this.y += v.y; return this; }
    sub(v) { this.x -= v.x; this.y -= v.y; return this; }
    mul(s) { this.x *= s; this.y *= s; return this; }
    div(s) { this.x /= s; this.y /= s; return this; }
    mag() { return Math.sqrt(this.x * this.x + this.y * this.y); }
    normalize() { const m = this.mag(); if (m > 0) this.div(m); return this; }
    limit(max) { const m = this.mag(); if (m > max) this.div(m).mul(max); return this; }
    dist(v) { const dx = this.x - v.x; const dy = this.y - v.y; return Math.sqrt(dx * dx + dy * dy); }
    clone() { return new Vector(this.x, this.y); }
    static zero() { return new Vector(0, 0); }
}

class SpatialHashGrid {
    constructor(cellSize, width, height) {
        this.cellSize = cellSize;
        this.width = width;
        this.height = height;
        this.grid = new Map();
        this.stats = { queries: 0, checked: 0 };
    }

    getCellKey(x, y) {
        const cellX = Math.floor(x / this.cellSize);
        const cellY = Math.floor(y / this.cellSize);
        return `${cellX},${cellY}`;
    }

    insert(boid) {
        const key = this.getCellKey(boid.pos.x, boid.pos.y);
        if (!this.grid.has(key)) {
            this.grid.set(key, []);
        }
        this.grid.get(key).push(boid);
        boid._gridKey = key;
    }

    remove(boid) {
        const key = boid._gridKey;
        if (key && this.grid.has(key)) {
            const cell = this.grid.get(key);
            const idx = cell.indexOf(boid);
            if (idx > -1) cell.splice(idx, 1);
            if (cell.length === 0) this.grid.delete(key);
        }
    }

    update(boid) {
        const newKey = this.getCellKey(boid.pos.x, boid.pos.y);
        if (boid._gridKey !== newKey) {
            this.remove(boid);
            this.insert(boid);
        }
    }

    queryNearby(x, y, radius) {
        this.stats.queries++;
        const nearby = [];
        const startX = Math.floor((x - radius) / this.cellSize);
        const startY = Math.floor((y - radius) / this.cellSize);
        const endX = Math.floor((x + radius) / this.cellSize);
        const endY = Math.floor((y + radius) / this.cellSize);

        for (let cx = startX; cx <= endX; cx++) {
            for (let cy = startY; cy <= endY; cy++) {
                const key = `${cx},${cy}`;
                const cell = this.grid.get(key);
                if (cell) {
                    for (const boid of cell) {
                        this.stats.checked++;
                        const dx = boid.pos.x - x;
                        const dy = boid.pos.y - y;
                        if (dx * dx + dy * dy <= radius * radius) {
                            nearby.push(boid);
                        }
                    }
                }
            }
        }
        return nearby;
    }

    rebuild(boids) {
        this.grid.clear();
        for (const boid of boids) {
            this.insert(boid);
        }
    }

    clear() {
        this.grid.clear();
        this.stats = { queries: 0, checked: 0 };
    }

    getStats() {
        return { ...this.stats, cellCount: this.grid.size };
    }
}

class UnionFind {
    constructor() { this.parent = new Map(); }
    find(x) {
        if (!this.parent.has(x)) this.parent.set(x, x);
        if (this.parent.get(x) !== x) this.parent.set(x, this.find(this.parent.get(x)));
        return this.parent.get(x);
    }
    union(x, y) {
        const xr = this.find(x);
        const yr = this.find(y);
        if (xr !== yr) this.parent.set(yr, xr);
    }
    getGroups() {
        const groups = new Map();
        for (const x of this.parent.keys()) {
            const root = this.find(x);
            if (!groups.has(root)) groups.set(root, []);
            groups.get(root).push(x);
        }
        return groups;
    }
}

class FlockTracker {
    constructor() {
        this.groups = new Map();
        this.groupIdCounter = 0;
        this.events = [];
    }

    updateGroups(boids, splitThreshold) {
        const uf = new UnionFind();
        for (let i = 0; i < boids.length; i++) {
            for (let j = i + 1; j < boids.length; j++) {
                if (boids[i].pos.dist(boids[j].pos) < splitThreshold) {
                    uf.union(boids[i].id, boids[j].id);
                }
            }
        }

        const groups = uf.getGroups();
        const newGroups = new Map();
        const idMapping = new Map();

        for (const [_, memberIds] of groups) {
            let existingGroupId = null;
            for (const id of memberIds) {
                const boid = boids.find(b => b.id === id);
                if (boid && boid.groupId !== null) {
                    existingGroupId = boid.groupId;
                    break;
                }
            }

            const groupId = existingGroupId !== null ? existingGroupId : this.groupIdCounter++;
            newGroups.set(groupId, memberIds);

            for (const id of memberIds) {
                idMapping.set(id, groupId);
            }
        }

        this.detectEvents(boids, idMapping);

        for (const boid of boids) {
            boid.groupId = idMapping.get(boid.id) ?? this.groupIdCounter++;
        }

        this.groups = newGroups;
        return this.groups;
    }

    detectEvents(boids, newMapping) {
        const prevGroups = new Map();
        for (const boid of boids) {
            if (boid.groupId !== null) {
                if (!prevGroups.has(boid.groupId)) prevGroups.set(boid.groupId, []);
                prevGroups.get(boid.groupId).push(boid.id);
            }
        }

        const newGroups = new Map();
        for (const [id, groupId] of newMapping) {
            if (!newGroups.has(groupId)) newGroups.set(groupId, []);
            newGroups.get(groupId).push(id);
        }

        for (const [prevGroupId, prevMembers] of prevGroups) {
            const targetGroups = new Set();
            for (const memberId of prevMembers) {
                const newGroupId = newMapping.get(memberId);
                if (newGroupId !== undefined) targetGroups.add(newGroupId);
            }
            if (targetGroups.size > 1) {
                this.events.push({
                    type: 'split',
                    fromGroup: prevGroupId,
                    toGroups: Array.from(targetGroups),
                    timestamp: Date.now()
                });
            }
        }

        for (const [newGroupId, newMembers] of newGroups) {
            const sourceGroups = new Set();
            for (const memberId of newMembers) {
                const boid = boids.find(b => b.id === memberId);
                if (boid && boid.groupId !== null) sourceGroups.add(boid.groupId);
            }
            if (sourceGroups.size > 1) {
                this.events.push({
                    type: 'merge',
                    fromGroups: Array.from(sourceGroups),
                    toGroup: newGroupId,
                    timestamp: Date.now()
                });
            }
        }

        if (this.events.length > 100) this.events = this.events.slice(-50);
    }

    getRecentEvents() { return [...this.events]; }
    getGroupCount() { return this.groups.size; }
}

class Behavior {
    constructor(name, weight = 1.0) {
        this.name = name;
        this.weight = weight;
        this.enabled = true;
        this.params = {};
    }
    setParam(key, value) { this.params[key] = value; return this; }
    getParam(key, defaultValue = null) { return this.params.hasOwnProperty(key) ? this.params[key] : defaultValue; }
    setWeight(weight) { this.weight = weight; return this; }
    enable() { this.enabled = true; return this; }
    disable() { this.enabled = false; return this; }
    calculate(boid, context, nearbyBoids) { return Vector.zero(); }
}

class SeparationBehavior extends Behavior {
    constructor(weight = 1.0) {
        super('separation', weight);
        this.setParam('perceptionRadius', 50);
        this.setParam('maxForce', 0.4);
    }
    calculate(boid, context, nearbyBoids) {
        const steering = Vector.zero();
        const perception = this.getParam('perceptionRadius', 50);
        const maxForce = this.getParam('maxForce', 0.4);
        let count = 0;
        for (const other of nearbyBoids) {
            if (other !== boid) {
                const d = boid.pos.dist(other.pos);
                if (d < perception && d > 0) {
                    const diff = boid.pos.clone().sub(other.pos);
                    diff.normalize().div(d);
                    steering.add(diff);
                    count++;
                }
            }
        }
        if (count > 0) {
            steering.div(count).normalize().mul(context.maxSpeed || 4).sub(boid.vel).limit(maxForce);
        }
        return steering;
    }
}

class AlignmentBehavior extends Behavior {
    constructor(weight = 1.0) {
        super('alignment', weight);
        this.setParam('perceptionRadius', 70);
        this.setParam('maxForce', 0.3);
    }
    calculate(boid, context, nearbyBoids) {
        const steering = Vector.zero();
        const perception = this.getParam('perceptionRadius', 70);
        const maxForce = this.getParam('maxForce', 0.3);
        let count = 0;
        for (const other of nearbyBoids) {
            if (other !== boid && boid.pos.dist(other.pos) < perception) {
                steering.add(other.vel);
                count++;
            }
        }
        if (count > 0) {
            steering.div(count).normalize().mul(context.maxSpeed || 4).sub(boid.vel).limit(maxForce);
        }
        return steering;
    }
}

class CohesionBehavior extends Behavior {
    constructor(weight = 1.0) {
        super('cohesion', weight);
        this.setParam('perceptionRadius', 70);
        this.setParam('maxForce', 0.2);
    }
    calculate(boid, context, nearbyBoids) {
        const steering = Vector.zero();
        const perception = this.getParam('perceptionRadius', 70);
        const maxForce = this.getParam('maxForce', 0.2);
        let count = 0;
        for (const other of nearbyBoids) {
            if (other !== boid && boid.pos.dist(other.pos) < perception) {
                steering.add(other.pos);
                count++;
            }
        }
        if (count > 0) {
            steering.div(count).sub(boid.pos).normalize().mul(context.maxSpeed || 4).sub(boid.vel).limit(maxForce);
        }
        return steering;
    }
}

class ObstacleAvoidanceBehavior extends Behavior {
    constructor(weight = 3.0) {
        super('obstacleAvoidance', weight);
        this.setParam('avoidDistance', 50);
        this.setParam('maxForce', 0.8);
    }
    calculate(boid, context) {
        const steering = Vector.zero();
        const obstacles = context.obstacles || [];
        const avoidDist = this.getParam('avoidDistance', 50);
        const maxForce = this.getParam('maxForce', 0.8);
        let count = 0;
        for (const obs of obstacles) {
            const d = boid.pos.dist(obs.pos);
            const effectiveDist = obs.radius + avoidDist;
            if (d < effectiveDist && d > 0) {
                const diff = boid.pos.clone().sub(obs.pos);
                diff.normalize().div(d).mul(2);
                steering.add(diff);
                count++;
            }
        }
        if (count > 0) {
            steering.div(count).normalize().mul((context.maxSpeed || 4) * 1.5).sub(boid.vel).limit(maxForce);
        }
        return steering;
    }
}

class PredatorAvoidanceBehavior extends Behavior {
    constructor(weight = 5.0) {
        super('predatorAvoidance', weight);
        this.setParam('avoidDistance', 120);
        this.setParam('maxForce', 1.2);
    }
    calculate(boid, context) {
        const steering = Vector.zero();
        const predators = context.predators || [];
        const avoidDist = this.getParam('avoidDistance', 120);
        const maxForce = this.getParam('maxForce', 1.2);
        let count = 0;
        for (const pred of predators) {
            const d = boid.pos.dist(pred.pos);
            if (d < avoidDist && d > 0) {
                const diff = boid.pos.clone().sub(pred.pos);
                diff.normalize().div(d).mul(3);
                steering.add(diff);
                count++;
            }
        }
        if (count > 0) {
            steering.div(count).normalize().mul((context.maxSpeed || 4) * 2).sub(boid.vel).limit(maxForce);
        }
        return steering;
    }
}

class WeightVector {
    constructor() { this.weights = new Map(); }
    set(behaviorName, weight) { this.weights.set(behaviorName, weight); return this; }
    get(behaviorName, defaultValue = 1.0) { return this.weights.get(behaviorName) || defaultValue; }
    remove(behaviorName) { this.weights.delete(behaviorName); return this; }
    clear() { this.weights.clear(); return this; }
    toObject() { const obj = {}; this.weights.forEach((v, k) => obj[k] = v); return obj; }
    fromObject(obj) { for (const [k, v] of Object.entries(obj)) this.weights.set(k, v); return this; }
    clone() { return new WeightVector().fromObject(this.toObject()); }
}

class Boid {
    constructor(x, y) {
        this.pos = new Vector(x, y);
        this.vel = new Vector(Math.random() * 2 - 1, Math.random() * 2 - 1).normalize().mul(Math.random() * 2 + 2);
        this.acc = new Vector();
        this.color = `hsl(${Math.random() * 60 + 180}, 70%, 60%)`;
        this.size = 8;
        this.id = Math.random().toString(36).substr(2, 9);
        this.groupId = null;
        this._gridKey = null;
    }
    applyForce(force) { this.acc.add(force); }
    update(maxSpeed = 4) { this.pos.add(this.vel); this.vel.add(this.acc).limit(maxSpeed); this.acc.mul(0); }
    edges(width, height) {
        if (this.pos.x > width) this.pos.x = 0;
        if (this.pos.x < 0) this.pos.x = width;
        if (this.pos.y > height) this.pos.y = 0;
        if (this.pos.y < 0) this.pos.y = height;
    }
    draw(ctx) {
        const angle = Math.atan2(this.vel.y, this.vel.x);
        ctx.save();
        ctx.translate(this.pos.x, this.pos.y);
        ctx.rotate(angle);
        ctx.fillStyle = this.color;
        ctx.beginPath();
        ctx.moveTo(this.size, 0);
        ctx.lineTo(-this.size * 0.6, -this.size * 0.5);
        ctx.lineTo(-this.size * 0.6, this.size * 0.5);
        ctx.closePath();
        ctx.fill();
        ctx.restore();
    }
    drawWithGroup(ctx) {
        const groupColors = ['#FF6B6B', '#4ECDC4', '#45B7D1', '#96CEB4', '#FFEAA7', '#DDA0DD', '#98D8C8', '#F7DC6F'];
        this.color = this.groupId !== null ? groupColors[this.groupId % groupColors.length] : '#888';
        this.draw(ctx);
    }
}

class BoidsEngineV2 {
    constructor(options = {}) {
        this.boids = [];
        this.behaviors = new Map();
        this.weightVector = new WeightVector();
        this.context = {
            boids: this.boids,
            obstacles: [],
            predators: [],
            maxSpeed: options.maxSpeed || 4,
            perception: options.perception || 70
        };
        this.width = options.width || 1000;
        this.height = options.height || 700;
        this.trailHistory = [];

        const cellSize = options.gridCellSize || options.perception || 70;
        this.spatialGrid = new SpatialHashGrid(cellSize, this.width, this.height);
        this.flockTracker = new FlockTracker();

        this.enableSpatialGrid = true;
        this.enableGroupTracking = true;
        this.groupSplitThreshold = options.groupSplitThreshold || 60;
        this.performanceStats = {
            frameTime: 0,
            gridCells: 0,
            checkedCount: 0,
            queryCount: 0
        };

        this._initDefaultBehaviors();
    }

    _initDefaultBehaviors() {
        this.addBehavior(new SeparationBehavior(1.5));
        this.addBehavior(new AlignmentBehavior(1.0));
        this.addBehavior(new CohesionBehavior(1.0));
        this.addBehavior(new ObstacleAvoidanceBehavior(3.0));
        this.addBehavior(new PredatorAvoidanceBehavior(5.0));
        this.updateWeightFromBehaviors();
    }

    addBehavior(behavior) {
        this.behaviors.set(behavior.name, behavior);
        this.weightVector.set(behavior.name, behavior.weight);
        return this;
    }

    removeBehavior(behaviorName) {
        this.behaviors.delete(behaviorName);
        this.weightVector.remove(behaviorName);
        return this;
    }

    getBehavior(behaviorName) { return this.behaviors.get(behaviorName); }
    enableBehavior(behaviorName) { const b = this.getBehavior(behaviorName); if (b) b.enable(); return this; }
    disableBehavior(behaviorName) { const b = this.getBehavior(behaviorName); if (b) b.disable(); return this; }
    setBehaviorWeight(behaviorName, weight) {
        const b = this.getBehavior(behaviorName);
        if (b) { b.setWeight(weight); this.weightVector.set(behaviorName, weight); }
        return this;
    }
    setBehaviorParam(behaviorName, paramKey, value) {
        const b = this.getBehavior(behaviorName);
        if (b) b.setParam(paramKey, value);
        return this;
    }

    updateWeightFromBehaviors() {
        this.behaviors.forEach((b, name) => this.weightVector.set(name, b.weight));
    }

    setWeightVector(weightObj) {
        this.weightVector.fromObject(weightObj);
        for (const [name, weight] of Object.entries(weightObj)) {
            const b = this.getBehavior(name);
            if (b) b.setWeight(weight);
        }
        return this;
    }

    getWeightVector() { return this.weightVector.clone(); }
    setObstacles(obstacles) { this.context.obstacles = obstacles; return this; }
    setPredators(predators) { this.context.predators = predators; return this; }
    setMaxSpeed(speed) { this.context.maxSpeed = speed; return this; }
    setPerception(perception) {
        this.context.perception = perception;
        this.behaviors.forEach(b => {
            if (b.getParam('perceptionRadius')) b.setParam('perceptionRadius', perception);
        });
        return this;
    }

    spawnBoid(x, y) {
        const boid = new Boid(x, y);
        this.boids.push(boid);
        return boid;
    }

    spawnBoids(count, bounds = null) {
        const w = bounds ? bounds.width : this.width;
        const h = bounds ? bounds.height : this.height;
        for (let i = 0; i < count; i++) this.spawnBoid(Math.random() * w, Math.random() * h);
        return this;
    }

    clearBoids() {
        this.boids = [];
        this.context.boids = this.boids;
        this.trailHistory = [];
        this.spatialGrid.clear();
        return this;
    }

    update() {
        const startTime = performance.now();

        if (this.enableSpatialGrid) {
            this.spatialGrid.rebuild(this.boids);
        }

        for (const boid of this.boids) {
            this._applyBehaviors(boid);
            boid.update(this.context.maxSpeed);
            boid.edges(this.width, this.height);
        }

        if (this.enableGroupTracking) {
            this.flockTracker.updateGroups(this.boids, this.groupSplitThreshold);
        }

        this._recordTrails();

        const gridStats = this.spatialGrid.getStats();
        this.performanceStats = {
            frameTime: performance.now() - startTime,
            gridCells: gridStats.cellCount,
            checkedCount: gridStats.checked,
            queryCount: gridStats.queries,
            boidCount: this.boids.length,
            groupCount: this.flockTracker.getGroupCount()
        };
    }

    _applyBehaviors(boid) {
        let nearbyBoids = this.boids;
        if (this.enableSpatialGrid) {
            nearbyBoids = this.spatialGrid.queryNearby(boid.pos.x, boid.pos.y, this.context.perception);
        }

        this.behaviors.forEach((behavior, name) => {
            if (behavior.enabled) {
                const force = behavior.calculate(boid, this.context, nearbyBoids);
                const weight = this.weightVector.get(name, behavior.weight);
                force.mul(weight);
                boid.applyForce(force);
            }
        });
    }

    _recordTrails() {
        const frameData = {
            timestamp: Date.now(),
            frame: this.trailHistory.length,
            boids: this.boids.map(b => ({
                id: b.id,
                groupId: b.groupId,
                x: b.pos.x,
                y: b.pos.y,
                vx: b.vel.x,
                vy: b.vel.y
            })),
            groupEvents: this.flockTracker.getRecentEvents().slice(-10),
            groupCount: this.flockTracker.getGroupCount(),
            stats: { ...this.performanceStats }
        };
        this.trailHistory.push(frameData);
        if (this.trailHistory.length > 1000) this.trailHistory.shift();
    }

    getTrails() { return [...this.trailHistory]; }

    draw(ctx, drawTrails = true, colorByGroup = false) {
        if (drawTrails && this.trailHistory.length > 1) {
            this._drawTrails(ctx);
        }
        for (const boid of this.boids) {
            if (colorByGroup) boid.drawWithGroup(ctx);
            else boid.draw(ctx);
        }
    }

    _drawTrails(ctx) {
        const historySize = Math.min(50, this.trailHistory.length);
        const recentFrames = this.trailHistory.slice(-historySize);
        for (let i = 0; i < this.boids.length; i++) {
            ctx.strokeStyle = this.boids[i].color;
            ctx.globalAlpha = 0.15;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            let started = false;
            for (let j = 0; j < recentFrames.length; j++) {
                const boidData = recentFrames[j].boids.find(b => b.id === this.boids[i].id);
                if (boidData) {
                    if (!started) { ctx.moveTo(boidData.x, boidData.y); started = true; }
                    else ctx.lineTo(boidData.x, boidData.y);
                }
            }
            ctx.stroke();
            ctx.globalAlpha = 1;
        }
    }

    calculateCohesionScore() {
        if (this.boids.length < 2) return 0;
        let totalDist = 0, pairs = 0;
        const perception = this.context.perception * 2;
        for (let i = 0; i < this.boids.length; i++) {
            for (let j = i + 1; j < this.boids.length; j++) {
                const d = this.boids[i].pos.dist(this.boids[j].pos);
                if (d < perception) { totalDist += d; pairs++; }
            }
        }
        if (pairs === 0) return 0;
        return Math.round(Math.max(0, 100 - (totalDist / pairs / 2)));
    }

    getStats() {
        return {
            boidCount: this.boids.length,
            obstacleCount: this.context.obstacles.length,
            predatorCount: this.context.predators.length,
            cohesionScore: this.calculateCohesionScore(),
            weightVector: this.weightVector.toObject(),
            behaviorCount: this.behaviors.size,
            groupCount: this.flockTracker.getGroupCount(),
            performance: { ...this.performanceStats }
        };
    }

    exportConfig() {
        const behaviorConfigs = {};
        this.behaviors.forEach((b, name) => {
            behaviorConfigs[name] = { weight: b.weight, enabled: b.enabled, params: { ...b.params } };
        });
        return {
            version: '2.0',
            maxSpeed: this.context.maxSpeed,
            perception: this.context.perception,
            width: this.width,
            height: this.height,
            enableSpatialGrid: this.enableSpatialGrid,
            enableGroupTracking: this.enableGroupTracking,
            groupSplitThreshold: this.groupSplitThreshold,
            gridCellSize: this.spatialGrid.cellSize,
            behaviors: behaviorConfigs,
            weightVector: this.weightVector.toObject(),
            exportedAt: new Date().toISOString()
        };
    }

    importConfig(config) {
        if (config.maxSpeed) this.setMaxSpeed(config.maxSpeed);
        if (config.perception) this.setPerception(config.perception);
        if (config.width) this.width = config.width;
        if (config.height) this.height = config.height;
        if (config.enableSpatialGrid !== undefined) this.enableSpatialGrid = config.enableSpatialGrid;
        if (config.enableGroupTracking !== undefined) this.enableGroupTracking = config.enableGroupTracking;
        if (config.groupSplitThreshold) this.groupSplitThreshold = config.groupSplitThreshold;
        if (config.weightVector) this.setWeightVector(config.weightVector);
        if (config.behaviors) {
            for (const [name, cfg] of Object.entries(config.behaviors)) {
                const b = this.getBehavior(name);
                if (b) {
                    b.setWeight(cfg.weight);
                    if (cfg.enabled) b.enable(); else b.disable();
                    if (cfg.params) for (const [k, v] of Object.entries(cfg.params)) b.setParam(k, v);
                }
            }
        }
        return this;
    }

    getPerformanceStats() { return { ...this.performanceStats }; }
    getGroupEvents() { return this.flockTracker.getRecentEvents(); }
    getGroups() { return Object.fromEntries(this.flockTracker.groups); }

    static createBehavior(type, ...args) {
        const map = {
            separation: SeparationBehavior,
            alignment: AlignmentBehavior,
            cohesion: CohesionBehavior,
            obstacleAvoidance: ObstacleAvoidanceBehavior,
            predatorAvoidance: PredatorAvoidanceBehavior
        };
        const Cls = map[type];
        if (Cls) return new Cls(...args);
        throw new Error(`Unknown behavior type: ${type}`);
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        Vector,
        SpatialHashGrid,
        UnionFind,
        FlockTracker,
        Behavior,
        SeparationBehavior,
        AlignmentBehavior,
        CohesionBehavior,
        ObstacleAvoidanceBehavior,
        PredatorAvoidanceBehavior,
        WeightVector,
        Boid,
        BoidsEngineV2
    };
}
