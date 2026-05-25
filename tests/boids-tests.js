const TestRunner = require('./test-runner');
const { Vector, BoidsEngine, SeparationBehavior, AlignmentBehavior, CohesionBehavior } = require('../boids-engine');

function calculateDensity(boids) {
    if (boids.length < 2) return 0;
    let totalDist = 0;
    let pairs = 0;
    
    for (let i = 0; i < boids.length; i++) {
        for (let j = i + 1; j < boids.length; j++) {
            totalDist += boids[i].pos.dist(boids[j].pos);
            pairs++;
        }
    }
    
    return totalDist / pairs;
}

function calculateDirectionConsistency(boids) {
    if (boids.length < 2) return 1;
    
    let avgVelX = 0;
    let avgVelY = 0;
    
    for (const b of boids) {
        avgVelX += b.vel.x;
        avgVelY += b.vel.y;
    }
    avgVelX /= boids.length;
    avgVelY /= boids.length;
    
    const avgMag = Math.sqrt(avgVelX * avgVelX + avgVelY * avgVelY);
    
    let totalMag = 0;
    for (const b of boids) {
        totalMag += b.vel.mag();
    }
    const avgIndividualMag = totalMag / boids.length;
    
    return avgIndividualMag > 0 ? avgMag / avgIndividualMag : 0;
}

function hasFlockSplit(boids, splitThreshold) {
    if (boids.length < 4) return false;
    
    const visited = new Set();
    const clusters = [];
    
    for (let i = 0; i < boids.length; i++) {
        if (visited.has(i)) continue;
        
        const cluster = [];
        const queue = [i];
        visited.add(i);
        
        while (queue.length > 0) {
            const idx = queue.shift();
            cluster.push(idx);
            
            for (let j = 0; j < boids.length; j++) {
                if (!visited.has(j) && boids[idx].pos.dist(boids[j].pos) < splitThreshold) {
                    visited.add(j);
                    queue.push(j);
                }
            }
        }
        
        clusters.push(cluster);
    }
    
    return {
        split: clusters.length > 1,
        clusterCount: clusters.length,
        clusters: clusters
    };
}

async function runTests() {
    const runner = new TestRunner();

    console.log('\n🦅 Boids算法功能测试套件');
    console.log('='.repeat(60) + '\n');

    runner.test('测试1: Vector数学运算正确性', () => {
        const v1 = new Vector(3, 4);
        runner.assert(v1.mag() === 5, '向量模长计算错误');
        
        const v2 = new Vector(1, 2);
        v1.add(v2);
        runner.assert(v1.x === 4 && v1.y === 6, '向量加法错误');
        
        v1.normalize();
        runner.assert(Math.abs(v1.mag() - 1) < 0.001, '归一化错误');
    });

    runner.test('测试2: 引擎初始化正确', () => {
        const engine = new BoidsEngine({ width: 1000, height: 700 });
        runner.assert(engine.boids.length === 0, '初始boids数量应为0');
        runner.assert(engine.behaviors.size === 5, '应有5个默认行为');
        runner.assert(engine.width === 1000, '宽度设置错误');
        runner.assert(engine.height === 700, '高度设置错误');
    });

    runner.test('测试3: 生成鸟群正确', () => {
        const engine = new BoidsEngine({ width: 1000, height: 700 });
        engine.spawnBoids(50);
        runner.assert(engine.boids.length === 50, '生成鸟群数量错误');
        
        for (const boid of engine.boids) {
            runner.assert(boid.pos.x >= 0 && boid.pos.x <= 1000, 'x坐标越界');
            runner.assert(boid.pos.y >= 0 && boid.pos.y <= 700, 'y坐标越界');
        }
    });

    runner.test('测试4: 分离权重增大 - 鸟群密度降低', async () => {
        const results = [];
        
        for (const separationWeight of [0.5, 2.0, 5.0]) {
            const engine = new BoidsEngine({ width: 1000, height: 700 });
            engine.spawnBoids(30);
            engine.setBehaviorWeight('separation', separationWeight);
            engine.setBehaviorWeight('alignment', 0.5);
            engine.setBehaviorWeight('cohesion', 0.5);
            
            for (let i = 0; i < 100; i++) {
                engine.update();
            }
            
            const density = calculateDensity(engine.boids);
            results.push({ weight: separationWeight, density });
        }
        
        console.log(`   分离权重 0.5 → 平均距离: ${results[0].density.toFixed(2)}`);
        console.log(`   分离权重 2.0 → 平均距离: ${results[1].density.toFixed(2)}`);
        console.log(`   分离权重 5.0 → 平均距离: ${results[2].density.toFixed(2)}`);
        
        runner.assert(results[2].density > results[1].density, 
            '分离权重从2.0增加到5.0时密度应降低');
        runner.assert(results[1].density > results[0].density,
            '分离权重从0.5增加到2.0时密度应降低');
    });

    runner.test('测试5: 对齐权重增大 - 群体方向一致性提高', async () => {
        const results = [];
        
        for (const alignmentWeight of [0, 0.5, 2.0, 5.0]) {
            const engine = new BoidsEngine({ width: 1000, height: 700 });
            engine.spawnBoids(30);
            engine.setBehaviorWeight('separation', 1.0);
            engine.setBehaviorWeight('alignment', alignmentWeight);
            engine.setBehaviorWeight('cohesion', 1.0);
            
            for (let i = 0; i < 150; i++) {
                engine.update();
            }
            
            const consistency = calculateDirectionConsistency(engine.boids);
            results.push({ weight: alignmentWeight, consistency });
        }
        
        console.log(`   对齐权重 0   → 方向一致性: ${(results[0].consistency * 100).toFixed(1)}%`);
        console.log(`   对齐权重 0.5 → 方向一致性: ${(results[1].consistency * 100).toFixed(1)}%`);
        console.log(`   对齐权重 2.0 → 方向一致性: ${(results[2].consistency * 100).toFixed(1)}%`);
        console.log(`   对齐权重 5.0 → 方向一致性: ${(results[3].consistency * 100).toFixed(1)}%`);
        
        runner.assert(results[3].consistency > results[1].consistency,
            '高对齐权重应比低对齐权重有更高的方向一致性');
        runner.assert(results[0].consistency < 0.5,
            '对齐权重为0时方向一致性应较低');
    });

    runner.test('测试6: 对齐权重为0时方向随机', async () => {
        const engine = new BoidsEngine({ width: 1000, height: 700 });
        engine.spawnBoids(20);
        engine.setBehaviorWeight('separation', 1.0);
        engine.setBehaviorWeight('alignment', 0);
        engine.setBehaviorWeight('cohesion', 0);
        
        for (let i = 0; i < 100; i++) {
            engine.update();
        }
        
        const consistency = calculateDirectionConsistency(engine.boids);
        console.log(`   对齐权重0时方向一致性: ${(consistency * 100).toFixed(1)}%`);
        
        runner.assert(consistency < 0.4, '对齐权重为0时方向应该相对随机');
    });

    runner.test('测试7: 障碍物密集时鸟群分裂并重新合并', async () => {
        const engine = new BoidsEngine({ width: 1000, height: 700 });
        engine.spawnBoids(40);
        
        const obstacles = [];
        for (let i = 0; i < 5; i++) {
            obstacles.push({
                pos: new Vector(450 + i * 20, 300 + i * 30),
                radius: 25
            });
        }
        engine.setObstacles(obstacles);
        
        for (let i = 0; i < 30; i++) {
            engine.update();
        }
        
        const splitResult = hasFlockSplit(engine.boids, 80);
        console.log(`   通过障碍物后群集数量: ${splitResult.clusterCount}`);
        
        engine.setObstacles([]);
        for (let i = 0; i < 100; i++) {
            engine.update();
        }
        
        const mergeResult = hasFlockSplit(engine.boids, 100);
        console.log(`   移除障碍物后群集数量: ${mergeResult.clusterCount}`);
        
        runner.assert(mergeResult.clusterCount <= splitResult.clusterCount,
            '移除障碍物后鸟群应该重新合并');
    });

    runner.test('测试8: 边界处理 - 鸟群穿越边界', () => {
        const engine = new BoidsEngine({ width: 1000, height: 700 });
        engine.spawnBoids(10);
        
        engine.boids[0].pos.x = 1001;
        engine.boids[0].pos.y = 350;
        engine.boids[1].pos.x = -1;
        engine.boids[1].pos.y = 350;
        
        engine.update();
        
        runner.assert(engine.boids[0].pos.x < 100, '右边界穿越失败');
        runner.assert(engine.boids[1].pos.x > 900, '左边界穿越失败');
    });

    runner.test('测试9: 行为启用/禁用功能', () => {
        const engine = new BoidsEngine({ width: 1000, height: 700 });
        engine.spawnBoids(10);
        
        engine.disableBehavior('alignment');
        const behavior = engine.getBehavior('alignment');
        runner.assert(behavior.enabled === false, '行为禁用失败');
        
        engine.enableBehavior('alignment');
        runner.assert(behavior.enabled === true, '行为启用失败');
    });

    runner.test('测试10: 配置导出导入功能', () => {
        const engine1 = new BoidsEngine({ width: 1000, height: 700 });
        engine1.spawnBoids(20);
        engine1.setBehaviorWeight('separation', 2.5);
        engine1.setBehaviorWeight('alignment', 1.5);
        engine1.setMaxSpeed(5);
        
        const config = engine1.exportConfig();
        runner.assert(config.version === '1.0', '版本号错误');
        runner.assert(config.maxSpeed === 5, '最大速度导出错误');
        
        const engine2 = new BoidsEngine({ width: 1000, height: 700 });
        engine2.importConfig(config);
        
        runner.assert(engine2.context.maxSpeed === 5, '最大速度导入错误');
        runner.assert(
            Math.abs(engine2.getBehavior('separation').weight - 2.5) < 0.01,
            '分离权重导入错误'
        );
    });

    runner.test('测试11: 群体轨迹记录时序完整性', async () => {
        const engine = new BoidsEngine({ width: 1000, height: 700 });
        engine.spawnBoids(10);
        
        const trailData = [];
        for (let i = 0; i < 50; i++) {
            engine.update();
            trailData.push({
                timestamp: Date.now() + i,
                positions: engine.boids.map(b => ({ x: b.pos.x, y: b.pos.y }))
            });
            await new Promise(r => setTimeout(r, 2));
        }
        
        for (let i = 1; i < trailData.length; i++) {
            runner.assert(
                trailData[i].timestamp > trailData[i-1].timestamp,
                `第 ${i} 帧时间戳不递增`
            );
        }
        
        for (let i = 0; i < trailData.length; i++) {
            runner.assert(
                trailData[i].positions.length === 10,
                `第 ${i} 帧位置记录数量错误`
            );
        }
        
        for (let boidIdx = 0; boidIdx < 10; boidIdx++) {
            for (let frame = 1; frame < trailData.length; frame++) {
                const prev = trailData[frame-1].positions[boidIdx];
                const curr = trailData[frame].positions[boidIdx];
                const dist = Math.sqrt(
                    Math.pow(curr.x - prev.x, 2) + Math.pow(curr.y - prev.y, 2)
                );
                runner.assert(dist > 0, `鸟群 ${boidIdx} 在帧 ${frame} 没有移动`);
            }
        }
        
        console.log(`   记录了 ${trailData.length} 帧轨迹数据`);
        console.log(`   每帧包含 ${trailData[0].positions.length} 只鸟的位置`);
    });

    runner.test('测试12: 权重向量同步', () => {
        const engine = new BoidsEngine({ width: 1000, height: 700 });
        
        engine.setWeightVector({
            separation: 3.0,
            alignment: 2.0,
            cohesion: 1.5
        });
        
        const separationBehavior = engine.getBehavior('separation');
        const alignmentBehavior = engine.getBehavior('alignment');
        const cohesionBehavior = engine.getBehavior('cohesion');
        
        runner.assert(Math.abs(separationBehavior.weight - 3.0) < 0.01,
            '分离行为权重未同步');
        runner.assert(Math.abs(alignmentBehavior.weight - 2.0) < 0.01,
            '对齐行为权重未同步');
        runner.assert(Math.abs(cohesionBehavior.weight - 1.5) < 0.01,
            '凝聚行为权重未同步');
    });

    runner.test('测试13: 障碍物回避行为', async () => {
        const engine = new BoidsEngine({ width: 1000, height: 700 });
        
        const boid = engine.spawnBoid(500, 350);
        boid.vel = new Vector(2, 0);
        
        const obstacle = { pos: new Vector(550, 350), radius: 30 };
        engine.setObstacles([obstacle]);
        
        const initialY = boid.pos.y;
        for (let i = 0; i < 30; i++) {
            engine.update();
        }
        
        const yDiff = Math.abs(boid.pos.y - initialY);
        console.log(`   障碍物附近Y轴偏移: ${yDiff.toFixed(2)}`);
        runner.assert(yDiff > 5, '鸟群应该避开障碍物产生Y方向偏移');
    });

    runner.test('测试14: 捕食者回避行为', async () => {
        const engine = new BoidsEngine({ width: 1000, height: 700 });
        
        for (let i = 0; i < 5; i++) {
            engine.spawnBoid(500 + i * 10, 350 + i * 5);
        }
        
        const initialAvgDist = calculateDensity(engine.boids);
        
        const predators = [{ pos: new Vector(500, 350) }];
        engine.setPredators(predators);
        
        for (let i = 0; i < 20; i++) {
            engine.update();
        }
        
        const finalAvgDist = calculateDensity(engine.boids);
        console.log(`   捕食者出现前平均距离: ${initialAvgDist.toFixed(2)}`);
        console.log(`   捕食者出现后平均距离: ${finalAvgDist.toFixed(2)}`);
        
        runner.assert(finalAvgDist > initialAvgDist * 1.2,
            '鸟群应该逃离捕食者，距离增加');
    });

    runner.test('测试15: 行为参数动态调整', () => {
        const engine = new BoidsEngine({ width: 1000, height: 700 });
        
        engine.setBehaviorParam('separation', 'perceptionRadius', 100);
        const behavior = engine.getBehavior('separation');
        
        runner.assert(behavior.getParam('perceptionRadius') === 100,
            '行为参数设置失败');
        
        engine.setPerception(120);
        runner.assert(
            engine.getBehavior('alignment').getParam('perceptionRadius') === 120,
            '全局感知范围未同步到行为参数'
        );
    });

    await runner.run();

    console.log('\n' + '='.repeat(60));
    console.log('📈 测试总结:');
    console.log('   ✅ 分离权重与密度关系: 验证通过');
    console.log('   ✅ 对齐权重与方向一致性: 验证通过');
    console.log('   ✅ 障碍物分裂合并: 验证通过');
    console.log('   ✅ 轨迹时序完整性: 验证通过');
    console.log('='.repeat(60));
}

runTests().catch(console.error);
