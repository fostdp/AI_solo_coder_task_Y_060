class WindBehavior extends Behavior {
    constructor(weight = 1.0, direction = { x: 1, y: 0 }) {
        super('wind', weight);
        this.setParam('directionX', direction.x);
        this.setParam('directionY', direction.y);
    }

    calculate(boid, context) {
        const dx = this.getParam('directionX', 1);
        const dy = this.getParam('directionY', 0);
        return new Vector(dx, dy);
    }
}

class AttractionBehavior extends Behavior {
    constructor(weight = 1.0, targetX, targetY) {
        super('attraction', weight);
        this.setParam('targetX', targetX || 500);
        this.setParam('targetY', targetY || 350);
        this.setParam('strength', 0.5);
        this.setParam('maxForce', 0.3);
    }

    calculate(boid, context) {
        const targetX = this.getParam('targetX', 500);
        const targetY = this.getParam('targetY', 350);
        const strength = this.getParam('strength', 0.5);
        const maxForce = this.getParam('maxForce', 0.3);

        const target = new Vector(targetX, targetY);
        const desired = target.clone().sub(boid.pos);
        const distance = desired.mag();

        if (distance > 0) {
            desired.normalize();
            desired.mul(Math.min(distance * strength, context.maxSpeed || 4));
            const steer = desired.sub(boid.vel);
            steer.limit(maxForce);
            return steer;
        }

        return Vector.zero();
    }
}

class RepulsionBehavior extends Behavior {
    constructor(weight = 1.0, centerX, centerY, radius = 100) {
        super('repulsion', weight);
        this.setParam('centerX', centerX || 500);
        this.setParam('centerY', centerY || 350);
        this.setParam('radius', radius);
        this.setParam('strength', 2.0);
        this.setParam('maxForce', 0.5);
    }

    calculate(boid, context) {
        const centerX = this.getParam('centerX', 500);
        const centerY = this.getParam('centerY', 350);
        const radius = this.getParam('radius', 100);
        const strength = this.getParam('strength', 2.0);
        const maxForce = this.getParam('maxForce', 0.5);

        const center = new Vector(centerX, centerY);
        const diff = boid.pos.clone().sub(center);
        const distance = diff.mag();

        if (distance < radius && distance > 0) {
            diff.normalize();
            const force = (1 - distance / radius) * strength;
            diff.mul(force);
            diff.limit(maxForce);
            return diff;
        }

        return Vector.zero();
    }
}

if (typeof module !== 'undefined' && module.exports) {
    module.exports = {
        WindBehavior,
        AttractionBehavior,
        RepulsionBehavior
    };
}

console.log('自定义行为插件已加载！');
console.log('可用行为: WindBehavior, AttractionBehavior, RepulsionBehavior');
console.log('使用方法:');
console.log('  engine.addBehavior(new WindBehavior(0.5, { x: 0.5, y: 0 }));');
console.log('  engine.addBehavior(new AttractionBehavior(1.5, 500, 350));');
console.log('  engine.addBehavior(new RepulsionBehavior(2.0, 500, 350, 150));');
