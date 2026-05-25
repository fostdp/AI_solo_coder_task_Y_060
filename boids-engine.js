class Vector {
    constructor(x = 0, y = 0) {
        this.x = x;
        this.y = y;
    }

    add(v) {
        this.x += v.x;
        this.y += v.y;
        return this;
    }

    sub(v) {
        this.x -= v.x;
        this.y -= v.y;
        return this;
    }

    mul(s) {
        this.x *= s;
        this.y *= s;
        return this;
    }

    div(s) {
        this.x /= s;
        this.y /= s;
        return this;
    }

    mag() {
        return Math.sqrt(this.x * this.x + this.y * this.y);
    }

    normalize() {
        const m = this.mag();
        if (m > 0) this.div(m);
        return this;
    }

    limit(max) {
        const m = this.mag();
        if (m > max) {
            this.div(m).mul(max);
        }
        return this;
    }

    dist(v) {
        const dx = this.x - v.x;
        const dy = this.y - v.y;
        return Math.sqrt(dx * dx + dy * dy);
    }

    clone() {
        return new Vector(this.x, this.y);
    }

    static zero() {
        return new Vector(0, 0);
    }
}

class Behavior {
    constructor(name, weight = 1.0) {
        this.name = name;
        this.weight = weight;
        this.enabled = true;
        this.params = {};
    }

    setParam(key, value) {
        this.params[key] = value;
        return this;
    }

    getParam(key, defaultValue = null) {
        return this.params.hasOwnProperty(key) ? this.params[key] : defaultValue;
    }

    setWeight(weight) {
        this.weight = weight;
        return this;
    }

    enable() {
        this.enabled = true;
        return this;
    }

    disable() {
        this.enabled = false;
        return this;
    }

    calculate(boid, context) {
        return Vector.zero();
    }
}

class SeparationBehavior extends Behavior {
    constructor(weight = 1.0) {
        super('separation', weight);
        this.setParam('perceptionRadius', 50);
        this.setParam('maxForce', 0.4);
    }

    calculate(boid, context) {
        const steering = Vector.zero();
        const boids = context.boids || [];
        const perception = this.getParam('perceptionRadius', 50);
        const maxForce = this.getParam('maxForce', 0.4);
        let count = 0;

        for (const other of boids) {
            const d = boid.pos.dist(other.pos);
            if (other !== boid && d < perception) {
                const diff = boid.pos.clone().sub(other.pos);
                diff.normalize();
                diff.div(d || 1);
                steering.add(diff);
                count++;
            }
        }

        if (count > 0) {
            steering.div(count);
            steering.normalize();
            steering.mul(context.maxSpeed || 4);
            steering.sub(boid.vel);
            steering.limit(maxForce);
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

    calculate(boid, context) {
        const steering = Vector.zero();
        const boids = context.boids || [];
        const perception = this.getParam('perceptionRadius', 70);
        const maxForce = this.getParam('maxForce', 0.3);
        let count = 0;

        for (const other of boids) {
            const d = boid.pos.dist(other.pos);
            if (other !== boid && d < perception) {
                steering.add(other.vel);
                count++;
            }
        }

        if (count > 0) {
            steering.div(count);
            steering.normalize();
            steering.mul(context.maxSpeed || 4);
            steering.sub(boid.vel);
            steering.limit(maxForce);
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

    calculate(boid, context) {
        const steering = Vector.zero();
        const boids = context.boids || [];
        const perception = this.getParam('perceptionRadius', 70);
        const maxForce = this.getParam('maxForce', 0.2);
        let count = 0;

        for (const other of boids) {
            const d = boid.pos.dist(other.pos);
            if (other !== boid && d < perception) {
                steering.add(other.pos);
                count++;
            }
        }

        if (count > 0) {
            steering.div(count);
            steering.sub(boid.pos);
            steering.normalize();
            steering.mul(context.maxSpeed || 4);
            steering.sub(boid.vel);
            steering.limit(maxForce);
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
            if (d < effectiveDist) {
                const diff = boid.pos.clone().sub(obs.pos);
                diff.normalize();
                diff.div(d || 1);
                diff.mul(2);
                steering.add(diff);
                count++;
            }
        }

        if (count > 0) {
            steering.div(count);
            steering.normalize();
            steering.mul((context.maxSpeed || 4) * 1.5);
            steering.sub(boid.vel);
            steering.limit(maxForce);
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
            if (d < avoidDist) {
                const diff = boid.pos.clone().sub(pred.pos);
                diff.normalize();
                diff.div(d || 1);
                diff.mul(3);
                steering.add(diff);
                count++;
            }
        }

        if (count > 0) {
            steering.div(count);
            steering.normalize();
            steering.mul((context.maxSpeed || 4) * 2);
            steering.sub(boid.vel);
            steering.limit(maxForce);
        }

        return steering;
    }
}

class WeightVector {
    constructor() {
        this.weights = new Map();
    }

    set(behaviorName, weight) {
        this.weights.set(behaviorName, weight);
        return this;
    }

    get(behaviorName, defaultValue = 1.0) {
        return this.weights.get(behaviorName) || defaultValue;
    }

    remove(behaviorName) {
        this.weights.delete(behaviorName);
        return this;
    }

    clear() {
        this.weights.clear();
        return this;
    }

    toObject() {
        const obj = {};
        this.weights.forEach((value, key) => {
            obj[key] = value;
        });
        return obj;
    }

    fromObject(obj) {
        for (const [key, value] of Object.entries(obj)) {
            this.weights.set(key, value);
        }
        return this;
    }

    clone() {
        const wv = new WeightVector();
        wv.fromObject(this.toObject());
        return wv;
    }
}

class Boid {
    constructor(x, y) {
        this.pos = new Vector(x, y);
        this.vel = new Vector(Math.random() * 2 - 1, Math.random() * 2 - 1);
        this.vel.normalize().mul(Math.random() * 2 + 2);
        this.acc = new Vector();
        this.color = `hsl(${Math.random() * 60 + 180}, 70%, 60%)`;
        this.size = 8;
        this.id = Math.random().toString(36).substr(2, 9);
    }

    applyForce(force) {
        this.acc.add(force);
    }

    update(maxSpeed = 4) {
        this.pos.add(this.vel);
        this.vel.add(this.acc);
        this.vel.limit(maxSpeed);
        this.acc.mul(0);
    }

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
}

class BoidsEngine {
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
        this.width = options.width || 800;
        this.height = options.height || 600;
        this.trailHistory = [];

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

    getBehavior(behaviorName) {
        return this.behaviors.get(behaviorName);
    }

    enableBehavior(behaviorName) {
        const behavior = this.getBehavior(behaviorName);
        if (behavior) behavior.enable();
        return this;
    }

    disableBehavior(behaviorName) {
        const behavior = this.getBehavior(behaviorName);
        if (behavior) behavior.disable();
        return this;
    }

    setBehaviorWeight(behaviorName, weight) {
        const behavior = this.getBehavior(behaviorName);
        if (behavior) {
            behavior.setWeight(weight);
            this.weightVector.set(behaviorName, weight);
        }
        return this;
    }

    setBehaviorParam(behaviorName, paramKey, value) {
        const behavior = this.getBehavior(behaviorName);
        if (behavior) {
            behavior.setParam(paramKey, value);
        }
        return this;
    }

    updateWeightFromBehaviors() {
        this.behaviors.forEach((behavior, name) => {
            this.weightVector.set(name, behavior.weight);
        });
    }

    setWeightVector(weightObj) {
        this.weightVector.fromObject(weightObj);
        for (const [name, weight] of Object.entries(weightObj)) {
            const behavior = this.getBehavior(name);
            if (behavior) {
                behavior.setWeight(weight);
            }
        }
        return this;
    }

    getWeightVector() {
        return this.weightVector.clone();
    }

    setObstacles(obstacles) {
        this.context.obstacles = obstacles;
        return this;
    }

    setPredators(predators) {
        this.context.predators = predators;
        return this;
    }

    setMaxSpeed(speed) {
        this.context.maxSpeed = speed;
        return this;
    }

    setPerception(perception) {
        this.context.perception = perception;
        this.behaviors.forEach(behavior => {
            if (behavior.getParam('perceptionRadius')) {
                behavior.setParam('perceptionRadius', perception);
            }
        });
        return this;
    }

    spawnBoid(x, y) {
        const boid = new Boid(x, y);
        this.boids.push(boid);
        return boid;
    }

    spawnBoids(count, bounds = null) {
        const width = bounds ? bounds.width : this.width;
        const height = bounds ? bounds.height : this.height;
        for (let i = 0; i < count; i++) {
            this.spawnBoid(Math.random() * width, Math.random() * height);
        }
        return this;
    }

    clearBoids() {
        this.boids = [];
        this.context.boids = this.boids;
        this.trailHistory = [];
        return this;
    }

    update() {
        for (const boid of this.boids) {
            this._applyBehaviors(boid);
            boid.update(this.context.maxSpeed);
            boid.edges(this.width, this.height);
        }
        this._recordTrails();
    }

    _applyBehaviors(boid) {
        this.behaviors.forEach((behavior, name) => {
            if (behavior.enabled) {
                const force = behavior.calculate(boid, this.context);
                const weight = this.weightVector.get(name, behavior.weight);
                force.mul(weight);
                boid.applyForce(force);
            }
        });
    }

    _recordTrails() {
        const positions = this.boids.map(b => ({ x: b.pos.x, y: b.pos.y }));
        this.trailHistory.push({
            timestamp: Date.now(),
            positions: positions
        });
        if (this.trailHistory.length > 300) {
            this.trailHistory.shift();
        }
    }

    getTrails() {
        return [...this.trailHistory];
    }

    draw(ctx, drawTrails = true) {
        if (drawTrails) {
            this._drawTrails(ctx);
        }

        for (const boid of this.boids) {
            boid.draw(ctx);
        }
    }

    _drawTrails(ctx) {
        if (this.trailHistory.length < 2) return;
        for (let i = 0; i < this.boids.length; i++) {
            ctx.strokeStyle = `hsla(${180 + i * 2}, 70%, 60%, 0.1)`;
            ctx.lineWidth = 1;
            ctx.beginPath();
            for (let j = Math.max(0, this.trailHistory.length - 50); j < this.trailHistory.length; j++) {
                const pos = this.trailHistory[j].positions[i];
                if (pos) {
                    if (j === Math.max(0, this.trailHistory.length - 50)) {
                        ctx.moveTo(pos.x, pos.y);
                    } else {
                        ctx.lineTo(pos.x, pos.y);
                    }
                }
            }
            ctx.stroke();
        }
    }

    calculateCohesionScore() {
        if (this.boids.length < 2) return 0;
        let totalDist = 0;
        let pairs = 0;
        const perception = this.context.perception * 2;

        for (let i = 0; i < this.boids.length; i++) {
            for (let j = i + 1; j < this.boids.length; j++) {
                const d = this.boids[i].pos.dist(this.boids[j].pos);
                if (d < perception) {
                    totalDist += d;
                    pairs++;
                }
            }
        }

        if (pairs === 0) return 0;
        const avgDist = totalDist / pairs;
        const score = Math.max(0, 100 - (avgDist / 2));
        return Math.round(score);
    }

    getStats() {
        return {
            boidCount: this.boids.length,
            obstacleCount: this.context.obstacles.length,
            predatorCount: this.context.predators.length,
            cohesionScore: this.calculateCohesionScore(),
            weightVector: this.weightVector.toObject(),
            behaviorCount: this.behaviors.size
        };
    }

    exportConfig() {
        const behaviorConfigs = {};
        this.behaviors.forEach((behavior, name) => {
            behaviorConfigs[name] = {
                weight: behavior.weight,
                enabled: behavior.enabled,
                params: { ...behavior.params }
            };
        });

        return {
            version: '1.0',
            maxSpeed: this.context.maxSpeed,
            perception: this.context.perception,
            width: this.width,
            height: this.height,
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

        if (config.weightVector) {
            this.setWeightVector(config.weightVector);
        }

        if (config.behaviors) {
            for (const [name, cfg] of Object.entries(config.behaviors)) {
                const behavior = this.getBehavior(name);
                if (behavior) {
                    behavior.setWeight(cfg.weight);
                    if (cfg.enabled) behavior.enable();
                    else behavior.disable();
                    if (cfg.params) {
                        for (const [key, value] of Object.entries(cfg.params)) {
                            behavior.setParam(key, value);
                        }
                    }
                }
            }
        }

        return this;
    }

    static createBehavior(type, ...args) {
        const behaviorMap = {
            'separation': SeparationBehavior,
            'alignment': AlignmentBehavior,
            'cohesion': CohesionBehavior,
            'obstacleAvoidance': ObstacleAvoidanceBehavior,
            'predatorAvoidance': PredatorAvoidanceBehavior
        };

        const BehaviorClass = behaviorMap[type];
        if (BehaviorClass) {
            return new BehaviorClass(...args);
        }
        throw new Error(`Unknown behavior type: ${type}`);
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        Vector,
        Behavior,
        SeparationBehavior,
        AlignmentBehavior,
        CohesionBehavior,
        ObstacleAvoidanceBehavior,
        PredatorAvoidanceBehavior,
        WeightVector,
        Boid,
        BoidsEngine
    };
}
