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
    }

    edges(width, height) {
        if (this.pos.x > width) this.pos.x = 0;
        if (this.pos.x < 0) this.pos.x = width;
        if (this.pos.y > height) this.pos.y = 0;
        if (this.pos.y < 0) this.pos.y = height;
    }

    update() {
        this.pos.add(this.vel);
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

const canvas = document.getElementById('canvas');
const ctx = canvas.getContext('2d');
const width = canvas.width;
const height = canvas.height;

let obstacles = [];
let predators = [];
let mode = 'observe';

const engine = new BoidsEngine({
    width: width,
    height: height,
    maxSpeed: 4,
    perception: 70
});

engine.spawnBoids(50);

function updateStats() {
    const stats = engine.getStats();
    document.getElementById('score').textContent = calculateScore();
    document.getElementById('birdCount').textContent = stats.boidCount;
    document.getElementById('obstacleCount').textContent = obstacles.length;
    document.getElementById('predatorCount').textContent = predators.length;
    document.getElementById('cohesionScore').textContent = stats.cohesionScore + '%';
}

function calculateScore() {
    const stats = engine.getStats();
    const obstacleBonus = obstacles.length * 10;
    const predatorBonus = predators.length * 20;
    const weights = engine.weightVector.toObject();
    const balancedParams = 
        (weights.separation > 0.5 && weights.separation < 3) &&
        (weights.alignment > 0.3 && weights.alignment < 3) &&
        (weights.cohesion > 0.3 && weights.cohesion < 3) ? 50 : 0;
    
    return Math.round(stats.cohesionScore + obstacleBonus + predatorBonus + balancedParams);
}

function animate() {
    ctx.fillStyle = 'rgba(15, 52, 96, 0.3)';
    ctx.fillRect(0, 0, width, height);

    for (const obs of obstacles) {
        obs.draw(ctx);
    }

    for (const pred of predators) {
        pred.edges(width, height);
        pred.update();
        pred.draw(ctx);
    }

    engine.setObstacles(obstacles);
    engine.setPredators(predators);
    engine.update();
    engine.draw(ctx, true);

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
    engine.clearBoids();
    engine.spawnBoids(50);
    obstacles = [];
    predators = [];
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

const sliderMappings = {
    'separation': 'separation',
    'alignment': 'alignment',
    'cohesion': 'cohesion',
    'perception': 'perception',
    'maxSpeed': 'maxSpeed'
};

Object.keys(sliderMappings).forEach(name => {
    const slider = document.getElementById(name);
    const display = document.getElementById(name + 'Value');
    
    slider.addEventListener('input', () => {
        const value = parseFloat(slider.value);
        display.textContent = value;
        
        if (name === 'maxSpeed') {
            engine.setMaxSpeed(value);
        } else if (name === 'perception') {
            engine.setPerception(value);
        } else {
            engine.setBehaviorWeight(name, value);
        }
    });
});

function saveConfiguration() {
    const config = engine.exportConfig();
    config.obstacles = obstacles.map(o => ({ x: o.pos.x, y: o.pos.y, radius: o.radius }));
    config.predators = predators.map(p => ({ x: p.pos.x, y: p.pos.y }));
    config.score = calculateScore();
    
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
            engine.importConfig(config);
            
            if (config.obstacles) {
                obstacles = config.obstacles.map(o => {
                    const obs = new Obstacle(o.x, o.y);
                    obs.radius = o.radius;
                    return obs;
                });
            }
            
            if (config.predators) {
                predators = config.predators.map(p => new Predator(p.x, p.y));
            }
            
            const weights = engine.weightVector.toObject();
            Object.keys(sliderMappings).forEach(name => {
                const slider = document.getElementById(name);
                const display = document.getElementById(name + 'Value');
                
                if (name === 'maxSpeed') {
                    slider.value = engine.context.maxSpeed;
                    display.textContent = engine.context.maxSpeed;
                } else if (name === 'perception') {
                    slider.value = engine.context.perception;
                    display.textContent = engine.context.perception;
                } else {
                    const weight = weights[name];
                    if (weight !== undefined) {
                        slider.value = weight;
                        display.textContent = weight;
                    }
                }
            });
            
        } catch (e) {
            console.log('无法加载保存的配置', e);
        }
    }
}

function addBehaviorToggleButtons() {
    const panel = document.querySelector('.panel');
    const toggleSection = document.createElement('div');
    toggleSection.className = 'control-group';
    toggleSection.innerHTML = `
        <h2 style="margin-bottom: 10px;">🔌 行为开关</h2>
        <div style="display: flex; flex-direction: column; gap: 8px;">
            <label style="display: flex; align-items: center; gap: 8px;">
                <input type="checkbox" id="toggle-separation" checked> 分离行为
            </label>
            <label style="display: flex; align-items: center; gap: 8px;">
                <input type="checkbox" id="toggle-alignment" checked> 对齐行为
            </label>
            <label style="display: flex; align-items: center; gap: 8px;">
                <input type="checkbox" id="toggle-cohesion" checked> 凝聚行为
            </label>
            <label style="display: flex; align-items: center; gap: 8px;">
                <input type="checkbox" id="toggle-obstacle" checked> 障碍物回避
            </label>
            <label style="display: flex; align-items: center; gap: 8px;">
                <input type="checkbox" id="toggle-predator" checked> 捕食者回避
            </label>
        </div>
    `;
    
    const existingStats = document.querySelector('.stats');
    panel.insertBefore(toggleSection, existingStats.parentNode);
    
    const behaviorToggles = {
        'toggle-separation': 'separation',
        'toggle-alignment': 'alignment',
        'toggle-cohesion': 'cohesion',
        'toggle-obstacle': 'obstacleAvoidance',
        'toggle-predator': 'predatorAvoidance'
    };
    
    Object.entries(behaviorToggles).forEach(([toggleId, behaviorName]) => {
        const toggle = document.getElementById(toggleId);
        if (toggle) {
            toggle.addEventListener('change', (e) => {
                if (e.target.checked) {
                    engine.enableBehavior(behaviorName);
                } else {
                    engine.disableBehavior(behaviorName);
                }
            });
        }
    });
}

addBehaviorToggleButtons();
loadConfiguration();
animate();
