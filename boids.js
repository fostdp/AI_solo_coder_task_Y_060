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
}

class Boid {
    constructor(x, y) {
        this.pos = new Vector(x, y);
        this.vel = new Vector(Math.random() * 2 - 1, Math.random() * 2 - 1);
        this.vel.normalize().mul(Math.random() * 2 + 2);
        this.acc = new Vector();
        this.color = `hsl(${Math.random() * 60 + 180}, 70%, 60%)`;
        this.size = 8;
    }

    edges(width, height) {
        if (this.pos.x > width) this.pos.x = 0;
        if (this.pos.x < 0) this.pos.x = width;
        if (this.pos.y > height) this.pos.y = 0;
        if (this.pos.y < 0) this.pos.y = height;
    }

    align(boids, perception) {
        const steering = new Vector();
        let total = 0;
        for (const other of boids) {
            const d = this.pos.dist(other.pos);
            if (other !== this && d < perception) {
                steering.add(other.vel);
                total++;
            }
        }
        if (total > 0) {
            steering.div(total);
            steering.normalize();
            steering.mul(params.maxSpeed);
            steering.sub(this.vel);
            steering.limit(0.3);
        }
        return steering;
    }

    cohesion(boids, perception) {
        const steering = new Vector();
        let total = 0;
        for (const other of boids) {
            const d = this.pos.dist(other.pos);
            if (other !== this && d < perception) {
                steering.add(other.pos);
                total++;
            }
        }
        if (total > 0) {
            steering.div(total);
            steering.sub(this.pos);
            steering.normalize();
            steering.mul(params.maxSpeed);
            steering.sub(this.vel);
            steering.limit(0.2);
        }
        return steering;
    }

    separation(boids, perception) {
        const steering = new Vector();
        let total = 0;
        for (const other of boids) {
            const d = this.pos.dist(other.pos);
            if (other !== this && d < perception * 0.6) {
                const diff = this.pos.clone().sub(other.pos);
                diff.normalize();
                diff.div(d || 1);
                steering.add(diff);
                total++;
            }
        }
        if (total > 0) {
            steering.div(total);
            steering.normalize();
            steering.mul(params.maxSpeed);
            steering.sub(this.vel);
            steering.limit(0.4);
        }
        return steering;
    }

    avoidObstacles(obstacles) {
        const steering = new Vector();
        let total = 0;
        for (const obs of obstacles) {
            const d = this.pos.dist(obs.pos);
            const avoidDist = obs.radius + 40;
            if (d < avoidDist) {
                const diff = this.pos.clone().sub(obs.pos);
                diff.normalize();
                diff.div(d || 1);
                diff.mul(2);
                steering.add(diff);
                total++;
            }
        }
        if (total > 0) {
            steering.div(total);
            steering.normalize();
            steering.mul(params.maxSpeed * 1.5);
            steering.sub(this.vel);
            steering.limit(0.8);
        }
        return steering;
    }

    avoidPredators(predators) {
        const steering = new Vector();
        let total = 0;
        for (const pred of predators) {
            const d = this.pos.dist(pred.pos);
            const avoidDist = 120;
            if (d < avoidDist) {
                const diff = this.pos.clone().sub(pred.pos);
                diff.normalize();
                diff.div(d || 1);
                diff.mul(3);
                steering.add(diff);
                total++;
            }
        }
        if (total > 0) {
            steering.div(total);
            steering.normalize();
            steering.mul(params.maxSpeed * 2);
            steering.sub(this.vel);
            steering.limit(1.2);
        }
        return steering;
    }

    flock(boids, obstacles, predators) {
        const perception = params.perception;
        const alignment = this.align(boids, perception).mul(params.alignment);
        const cohesion = this.cohesion(boids, perception).mul(params.cohesion);
        const separation = this.separation(boids, perception).mul(params.separation);
        const obstacleAvoid = this.avoidObstacles(obstacles).mul(3);
        const predatorAvoid = this.avoidPredators(predators).mul(5);

        this.acc.add(alignment);
        this.acc.add(cohesion);
        this.acc.add(separation);
        this.acc.add(obstacleAvoid);
        this.acc.add(predatorAvoid);
    }

    update() {
        this.pos.add(this.vel);
        this.vel.add(this.acc);
        this.vel.limit(params.maxSpeed);
        this.acc.mul(0);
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

class Obstacle {
    constructor(x, y) {
        this.pos = new Vector(x, y);
        this.radius = 30 + Math.random() * 20;
    }

    draw(ctx) {
        const gradient = ctx.createRadialGradient(
            this.pos.x, this.pos.y, 0,
            this.pos.x, this.pos.y, this.radius
        );
        gradient.addColorStop(0, '#4ecca3');
        gradient.addColorStop(0.7, '#2d8f6f');
        gradient.addColorStop(1, '#1a5342');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.arc(this.pos.x, this.pos.y, this.radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = '#4ecca3';
        ctx.lineWidth = 2;
        ctx.stroke();
    }
}

class Predator {
    constructor(x, y) {
        this.pos = new Vector(x, y);
        this.vel = new Vector(Math.random() * 2 - 1, Math.random() * 2 - 1);
        this.vel.normalize().mul(1.5);
        this.radius = 25;
        this.angle = 0;
    }

    edges(width, height) {
        if (this.pos.x > width) this.pos.x = 0;
        if (this.pos.x < 0) this.pos.x = width;
        if (this.pos.y > height) this.pos.y = 0;
        if (this.pos.y < 0) this.pos.y = height;
    }

    update() {
        this.pos.add(this.vel);
        this.angle += 0.02;
    }

    draw(ctx) {
        ctx.save();
        ctx.translate(this.pos.x, this.pos.y);
        ctx.rotate(Math.atan2(this.vel.y, this.vel.x));
        
        const gradient = ctx.createRadialGradient(0, 0, 0, 0, 0, this.radius);
        gradient.addColorStop(0, '#e94560');
        gradient.addColorStop(0.7, '#b83248');
        gradient.addColorStop(1, '#8a2435');
        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.moveTo(this.radius, 0);
        ctx.lineTo(-this.radius * 0.8, -this.radius * 0.7);
        ctx.lineTo(-this.radius * 0.4, 0);
        ctx.lineTo(-this.radius * 0.8, this.radius * 0.7);
        ctx.closePath();
        ctx.fill();
        
        ctx.strokeStyle = '#ff6b81';
        ctx.lineWidth = 2;
        ctx.stroke();
        
        ctx.restore();

        ctx.strokeStyle = 'rgba(233, 69, 96, 0.2)';
        ctx.setLineDash([5, 5]);
        ctx.beginPath();
        ctx.arc(this.pos.x, this.pos.y, 120, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
    }
}

const params = {
    separation: 1.5,
    alignment: 1.0,
    cohesion: 1.0,
    perception: 70,
    maxSpeed: 4
};

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const width = canvas.width;
const height = canvas.height;

let boids = [];
let obstacles = [];
let predators = [];
let score = 0;
let mode = 'observe';
let trailHistory = [];

function initBoids(count = 50) {
    boids = [];
    for (let i = 0; i < count; i++) {
        boids.push(new Boid(
            Math.random() * width,
            Math.random() * height
        ));
    }
}

function calculateCohesionScore() {
    if (boids.length < 2) return 0;
    let totalDist = 0;
    let pairs = 0;
    for (let i = 0; i < boids.length; i++) {
        for (let j = i + 1; j < boids.length; j++) {
            const d = boids[i].pos.dist(boids[j].pos);
            if (d < params.perception * 2) {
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

function calculateScore() {
    const cohesionScore = calculateCohesionScore();
    const obstacleBonus = obstacles.length * 10;
    const predatorBonus = predators.length * 20;
    const balancedParams = 
        (params.separation > 0.5 && params.separation < 3) &&
        (params.alignment > 0.3 && params.alignment < 3) &&
        (params.cohesion > 0.3 && params.cohesion < 3) ? 50 : 0;
    
    return Math.round(cohesionScore + obstacleBonus + predatorBonus + balancedParams);
}

function updateStats() {
    document.getElementById('score').textContent = calculateScore();
    document.getElementById('birdCount').textContent = boids.length;
    document.getElementById('obstacleCount').textContent = obstacles.length;
    document.getElementById('predatorCount').textContent = predators.length;
    document.getElementById('cohesionScore').textContent = calculateCohesionScore() + '%';
}

function recordTrail() {
    const positions = boids.map(b => ({ x: b.pos.x, y: b.pos.y }));
    trailHistory.push({
        timestamp: Date.now(),
        positions: positions
    });
    if (trailHistory.length > 300) {
        trailHistory.shift();
    }
}

function drawTrails() {
    if (trailHistory.length < 2) return;
    for (let i = 0; i < boids.length; i++) {
        ctx.strokeStyle = `hsla(${180 + i * 2}, 70%, 60%, 0.1)`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let j = Math.max(0, trailHistory.length - 50); j < trailHistory.length; j++) {
            const pos = trailHistory[j].positions[i];
            if (pos) {
                if (j === Math.max(0, trailHistory.length - 50)) {
                    ctx.moveTo(pos.x, pos.y);
                } else {
                    ctx.lineTo(pos.x, pos.y);
                }
            }
        }
        ctx.stroke();
    }
}

function animate() {
    ctx.fillStyle = 'rgba(15, 52, 96, 0.3)';
    ctx.fillRect(0, 0, width, height);

    drawTrails();

    for (const obs of obstacles) {
        obs.draw(ctx);
    }

    for (const pred of predators) {
        pred.edges(width, height);
        pred.update();
        pred.draw(ctx);
    }

    for (const boid of boids) {
        boid.edges(width, height);
        boid.flock(boids, obstacles, predators);
        boid.update();
        boid.draw(ctx);
    }

    recordTrail();
    updateStats();
    requestAnimationFrame(animate);
}

canvas.addEventListener('click', (e) => {
    const rect = canvas.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (mode === 'obstacle') {
        obstacles.push(new Obstacle(x, y));
    } else if (mode === 'predator') {
        predators.push(new Predator(x, y));
    }
});

document.getElementById('btnObstacle').addEventListener('click', () => {
    mode = mode === 'obstacle' ? 'observe' : 'obstacle';
    updateModeButtons();
});

document.getElementById('btnPredator').addEventListener('click', () => {
    mode = mode === 'predator' ? 'observe' : 'predator';
    updateModeButtons();
});

document.getElementById('btnReset').addEventListener('click', () => {
    initBoids(50);
    obstacles = [];
    predators = [];
    trailHistory = [];
});

document.getElementById('btnSave').addEventListener('click', () => {
    saveConfiguration();
});

function updateModeButtons() {
    const btnObstacle = document.getElementById('btnObstacle');
    const btnPredator = document.getElementById('btnPredator');
    const indicator = document.getElementById('modeIndicator');

    btnObstacle.classList.toggle('active', mode === 'obstacle');
    btnPredator.classList.toggle('active', mode === 'predator');
    
    const modeNames = {
        'observe': '观察',
        'obstacle': '放置障碍物',
        'predator': '放置捕食者'
    };
    indicator.textContent = `模式: ${modeNames[mode]}`;
}

const sliders = ['separation', 'alignment', 'cohesion', 'perception', 'maxSpeed'];
sliders.forEach(name => {
    const slider = document.getElementById(name);
    const display = document.getElementById(name + 'Value');
    slider.addEventListener('input', () => {
        params[name] = parseFloat(slider.value);
        display.textContent = slider.value;
    });
});

function saveConfiguration() {
    const config = {
        params: { ...params },
        obstacles: obstacles.map(o => ({ x: o.pos.x, y: o.pos.y, radius: o.radius })),
        predators: predators.map(p => ({ x: p.pos.x, y: p.pos.y })),
        score: calculateScore(),
        timestamp: new Date().toISOString()
    };
    
    localStorage.setItem('boidsConfig', JSON.stringify(config));
    
    const blob = new Blob([JSON.stringify(config, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `boids-config-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    
    alert('配置已保存！');
}

function loadConfiguration() {
    const saved = localStorage.getItem('boidsConfig');
    if (saved) {
        try {
            const config = JSON.parse(saved);
            Object.assign(params, config.params);
            sliders.forEach(name => {
                const slider = document.getElementById(name);
                const display = document.getElementById(name + 'Value');
                slider.value = params[name];
                display.textContent = params[name];
            });
            obstacles = config.obstacles.map(o => {
                const obs = new Obstacle(o.x, o.y);
                obs.radius = o.radius;
                return obs;
            });
            predators = config.predators.map(p => new Predator(p.x, p.y));
        } catch (e) {
            console.log('无法加载保存的配置');
        }
    }
}

initBoids(50);
loadConfiguration();
animate();
